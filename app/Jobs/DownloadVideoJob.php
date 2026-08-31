<?php

namespace App\Jobs;

use App\Utils\PlatformDetector;
use App\Utils\StatusMessages;
use App\Utils\ToolJobCancellation;
use App\Utils\ToolResultAccess;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class DownloadVideoJob implements ShouldBeUnique, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    private const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

    private const FILE_MARKER = '__MEDIAFORGE_FILE__';

    private const ID_MARKER = '__MEDIAFORGE_ID__';

    private const PROGRESS_MARKER = '__MEDIAFORGE_PROGRESS__';

    public int $timeout = 600;

    public int $tries = 3;

    public int $uniqueFor = 900;

    /** @var array<int, int> */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public string $url,
        public string $jobId,
        public string $quality = '1080p',
        public string $fingerprint = '',
    ) {}

    public function handle(): void
    {
        $tempPath = null;

        try {
            if ($this->finishCancellation()) {
                return;
            }

            $platform = PlatformDetector::detect($this->url);
            $this->updateStatus('processing', 10, ['platform' => $platform['name']]);

            $tempDirectory = storage_path('app/temp');

            if (! is_dir($tempDirectory) && ! mkdir($tempDirectory, 0755, true) && ! is_dir($tempDirectory)) {
                throw new RuntimeException('storage_error');
            }

            $this->updateStatus('downloading', 20);

            $process = Process::timeout($this->timeout)->start(
                $this->command($tempDirectory),
                function (string $type, string $output): void {
                    $this->recordProgress($output);
                },
            );

            while ($process->running()) {
                if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
                    $process->stop(1);
                    $this->finishCancellation();

                    return;
                }

                $process->ensureNotTimedOut();
                usleep(100_000);
            }

            $result = $process->wait();

            if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
                try {
                    $tempPath = $this->extractFinalPath(
                        $result->output()."\n".$result->errorOutput(),
                        $tempDirectory,
                    );
                } catch (Throwable) {
                    $tempPath = null;
                }

                $this->finishCancellation($tempPath);

                return;
            }

            if ($result->failed()) {
                $errorCode = $this->classifyDownloadError($result->errorOutput());

                Log::warning('yt-dlp media download failed', [
                    'jobId' => $this->jobId,
                    'exitCode' => $result->exitCode(),
                    'errorCode' => $errorCode,
                    'diagnostic' => $this->sanitizedDiagnostic($result->errorOutput()),
                ]);

                if (in_array($errorCode, ['file_too_large', 'media_unavailable'], true)) {
                    $this->handleFailure($errorCode);

                    return;
                }

                throw new RuntimeException($errorCode);
            }

            $tempPath = $this->extractFinalPath($result->output()."\n".$result->errorOutput(), $tempDirectory);

            if ($this->finishCancellation($tempPath)) {
                return;
            }

            $fileSize = filesize($tempPath);

            if ($fileSize === false) {
                throw new RuntimeException('storage_error');
            }

            if ($fileSize > self::MAX_FILE_SIZE_BYTES) {
                $this->handleFailure('file_too_large');

                return;
            }

            $this->updateStatus('moving_file', 90);

            $filename = basename($tempPath);
            $stream = fopen($tempPath, 'rb');

            if ($stream === false) {
                throw new RuntimeException('storage_error');
            }

            try {
                $stored = Storage::disk('local')->put("downloads/{$filename}", $stream);
            } finally {
                fclose($stream);
            }

            if (! $stored) {
                throw new RuntimeException('storage_error');
            }

            if ($this->finishCancellation($tempPath, $filename)) {
                return;
            }

            $this->updateStatus('completed', 100, [
                'filename' => $filename,
                'downloadName' => $this->downloadName($filename),
                'fileSize' => $this->formatFileSize($fileSize),
                'expiresAt' => ToolResultAccess::expiration()->toISOString(),
            ]);
        } finally {
            if (is_string($tempPath) && is_file($tempPath)) {
                unlink($tempPath);
            }
        }
    }

    public function uniqueId(): string
    {
        $fingerprint = $this->fingerprint !== ''
            ? $this->fingerprint
            : hash('sha256', $this->url.'|'.$this->quality);

        return "media-download:{$fingerprint}";
    }

    /** @return array<int, string> */
    private function command(string $tempDirectory): array
    {
        $outputTemplate = $tempDirectory.'/'.substr($this->jobId, 0, 26).'_%(title).80B'.self::ID_MARKER.'%(id)s.%(ext)s';
        $command = [
            $this->findYtDlp(),
            '--ignore-config',
            '--no-playlist',
            '--no-warnings',
            '--no-simulate',
            '--newline',
            '--max-filesize',
            '100M',
            '--progress-template',
            'download:'.self::PROGRESS_MARKER.'%(progress._percent_str)s',
            '--print',
            'after_move:'.self::FILE_MARKER.'%(filepath)s',
            '--restrict-filenames',
            '-o',
            $outputTemplate,
            ...$this->formatArguments(),
            $this->url,
        ];

        return $command;
    }

    /** @return array<int, string> */
    private function formatArguments(): array
    {
        if ($this->quality === 'audio') {
            return [
                '-f',
                'ba/b',
                '--extract-audio',
                '--audio-format',
                'mp3',
                '--audio-quality',
                '320K',
            ];
        }

        $format = match ($this->quality) {
            '360p' => 'bv*[height<=360]+ba/b[height<=360]/b',
            '480p' => 'bv*[height<=480]+ba/b[height<=480]/b',
            '720p' => 'bv*[height<=720]+ba/b[height<=720]/b',
            default => 'bv*[height<=1080]+ba/b[height<=1080]/b',
        };

        return ['-f', $format];
    }

    private function recordProgress(string $output): void
    {
        if (preg_match('/'.self::PROGRESS_MARKER.'\s*([0-9]+(?:\.[0-9]+)?)%/', $output, $matches) !== 1) {
            return;
        }

        $downloadProgress = min(100, max(0, (float) $matches[1]));
        $mappedProgress = 20 + (int) round($downloadProgress * 0.65);
        $this->updateStatus('downloading', $mappedProgress);
    }

    private function extractFinalPath(string $output, string $tempDirectory): string
    {
        if (preg_match_all('/^'.self::FILE_MARKER.'(.+)$/m', str_replace("\r", '', $output), $matches) === 0) {
            throw new RuntimeException('output_missing');
        }

        $reportedPath = trim((string) end($matches[1]));
        $realPath = realpath($reportedPath);
        $realTempDirectory = realpath($tempDirectory);

        if ($realPath === false || $realTempDirectory === false || ! is_file($realPath)) {
            throw new RuntimeException('output_missing');
        }

        if (! str_starts_with($realPath, $realTempDirectory.DIRECTORY_SEPARATOR)) {
            throw new RuntimeException('unsafe_output_path');
        }

        return $realPath;
    }

    /** @param array<string, mixed> $context */
    private function updateStatus(string $status, int $progress, array $context = []): void
    {
        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        $data = Cache::get("download:{$this->jobId}", []);
        $data['status'] = $status;
        $data['progress'] = $progress;
        $data['message'] = StatusMessages::getHumanMessage($status, $context);
        $data['logs'] = $this->getLogs($status, $context);
        $data['timestamp'] = now()->toISOString();

        foreach (['platform', 'filename', 'downloadName', 'fileSize', 'expiresAt'] as $key) {
            if (array_key_exists($key, $context)) {
                $data[$key] = $context[$key];
            }
        }

        unset($data['error']);

        Cache::put("download:{$this->jobId}", $data, now()->addHours(24));
    }

    /** @param array<string, mixed> $context */
    private function getLogs(string $status, array $context = []): array
    {
        $logs = Cache::get("download:{$this->jobId}:logs", []);
        $newMessage = StatusMessages::getLogMessage($status, $context);
        $lastLog = end($logs);

        if (is_array($lastLog) && ($lastLog['message'] ?? null) === $newMessage) {
            return $logs;
        }

        $logs[] = [
            'message' => $newMessage,
            'timestamp' => now()->toISOString(),
            'level' => $status === 'failed' ? 'error' : 'info',
        ];

        Cache::put("download:{$this->jobId}:logs", $logs, now()->addHours(24));

        return $logs;
    }

    private function handleFailure(string $errorCode): void
    {
        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        $data = Cache::get("download:{$this->jobId}", []);
        $data['status'] = 'failed';
        $data['progress'] = 0;
        $data['message'] = StatusMessages::getErrorMessage($errorCode);
        $data['error'] = $errorCode;
        $data['logs'] = $this->getLogs('failed', ['error' => $errorCode]);
        $data['timestamp'] = now()->toISOString();

        Cache::put("download:{$this->jobId}", $data, now()->addHour());

        if ($this->fingerprint !== '') {
            Cache::forget("download:fingerprint:{$this->fingerprint}");
        }
    }

    private function finishCancellation(?string $tempPath = null, ?string $storedFilename = null): bool
    {
        if (! ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return false;
        }

        if (is_string($tempPath) && is_file($tempPath)) {
            unlink($tempPath);
        }

        if (is_string($storedFilename) && $storedFilename !== '') {
            Storage::disk('local')->delete("downloads/{$storedFilename}");
        }

        if ($this->fingerprint !== '') {
            Cache::forget("download:fingerprint:{$this->fingerprint}");
        }

        return true;
    }

    private function findYtDlp(): string
    {
        $configuredPath = config('services.yt_dlp.binary');
        $paths = array_filter([
            is_string($configuredPath) ? trim($configuredPath) : null,
            '/usr/local/bin/yt-dlp',
            '/usr/bin/yt-dlp',
        ]);

        foreach ($paths as $path) {
            if (is_executable($path)) {
                return $path;
            }
        }

        $result = Process::run(['which', 'yt-dlp']);
        $path = trim($result->output());

        if ($result->successful() && $path !== '' && is_executable($path)) {
            return $path;
        }

        throw new RuntimeException('yt_dlp_missing');
    }

    private function classifyDownloadError(string $errorOutput): string
    {
        $normalizedError = strtolower($errorOutput);

        if (str_contains($normalizedError, 'larger than max-filesize')) {
            return 'file_too_large';
        }

        foreach ([
            'this video is unavailable',
            'video unavailable',
            'private video',
            'has been removed',
            'not available in your country',
        ] as $unavailableMessage) {
            if (str_contains($normalizedError, $unavailableMessage)) {
                return 'media_unavailable';
            }
        }

        foreach ([
            'name or service not known',
            'temporary failure in name resolution',
            'network is unreachable',
            'connection refused',
            'connection reset',
            'timed out',
        ] as $networkMessage) {
            if (str_contains($normalizedError, $networkMessage)) {
                return 'network_error';
            }
        }

        return 'platform_error';
    }

    private function sanitizedDiagnostic(string $errorOutput): string
    {
        $diagnostic = preg_replace('/https?:\/\/\S+/i', '[url]', trim($errorOutput)) ?? '';

        return Str::limit($diagnostic, 500);
    }

    private function formatFileSize(int $bytes): string
    {
        $units = ['B', 'KB', 'MB', 'GB'];
        $power = min((int) floor(log(max($bytes, 1), 1024)), count($units) - 1);

        return round($bytes / (1024 ** $power), 2).' '.$units[$power];
    }

    private function downloadName(string $filename): string
    {
        $extension = Str::lower(pathinfo($filename, PATHINFO_EXTENSION));
        $stem = pathinfo($filename, PATHINFO_FILENAME);
        $jobPrefix = substr($this->jobId, 0, 26).'_';

        if (str_starts_with($stem, $jobPrefix)) {
            $stem = substr($stem, strlen($jobPrefix));
        }

        $title = Str::of(Str::before($stem, self::ID_MARKER))
            ->replace('_', ' ')
            ->squish()
            ->trim(' .-_')
            ->limit(120, '')
            ->toString();

        if ($title === '') {
            $title = 'media-download';
        }

        return $extension === '' ? $title : "{$title}.{$extension}";
    }

    public function failed(Throwable $exception): void
    {
        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        $errorCode = in_array($exception->getMessage(), [
            'file_too_large',
            'media_unavailable',
            'platform_error',
            'network_error',
            'output_missing',
            'unsafe_output_path',
            'storage_error',
            'yt_dlp_missing',
        ], true) ? $exception->getMessage() : 'unknown';

        Log::error('Media download job exhausted its retries', [
            'jobId' => $this->jobId,
            'errorCode' => $errorCode,
        ]);

        $this->handleFailure($errorCode);
    }
}
