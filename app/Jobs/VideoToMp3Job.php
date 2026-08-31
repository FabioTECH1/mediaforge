<?php

namespace App\Jobs;

use App\Utils\ToolJobCancellation;
use App\Utils\ToolResultAccess;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Number;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class VideoToMp3Job implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 600;

    public int $tries = 3;

    /**
     * @var array<int, int>
     */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public string $jobId,
        public string $inputPath,
        public string $originalName,
        public string $fingerprint = '',
    ) {}

    public function handle(): void
    {
        $disk = Storage::disk('local');
        $outputPath = 'downloads/'.$this->outputFilename();

        try {
            if ($this->finishCancellation($outputPath)) {
                return;
            }

            if (! $disk->exists($this->inputPath)) {
                throw new RuntimeException('The source video is unavailable.');
            }

            $disk->makeDirectory('downloads');
            $inputAbsolutePath = $disk->path($this->inputPath);
            $outputAbsolutePath = $disk->path($outputPath);
            $media = $this->probeMedia($inputAbsolutePath);

            if ($this->finishCancellation($outputPath)) {
                return;
            }

            if ($media['hasAudio'] === false) {
                $this->recordPermanentFailure(
                    'no_audio_stream',
                    'This video does not contain an audio track. Choose a video recorded or downloaded with audio.',
                );
                $this->cleanupFiles($outputPath, deleteInput: true);

                return;
            }

            $this->updateStatus(
                progress: 15,
                logs: ['Extracting the audio track...'],
            );

            $process = Process::timeout($this->timeout)->start(
                $this->ffmpegCommand($inputAbsolutePath, $outputAbsolutePath),
                function (string $type, string $output) use ($media): void {
                    $this->recordProgress($output, $media['duration']);
                },
            );

            while ($process->running()) {
                if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
                    $process->stop(1);
                    $this->finishCancellation($outputPath);

                    return;
                }

                $process->ensureNotTimedOut();
                usleep(100_000);
            }

            $result = $process->wait();

            $this->recordProgress($result->output(), $media['duration']);

            if ($this->finishCancellation($outputPath)) {
                return;
            }

            if ($result->failed()) {
                Log::warning('FFmpeg could not extract audio.', [
                    'job_id' => $this->jobId,
                    'exit_code' => $result->exitCode(),
                ]);

                $this->recordPermanentFailure(
                    'conversion_failed',
                    'The audio track could not be decoded. It may be damaged or use an unsupported audio format.',
                );
                $this->cleanupFiles($outputPath, deleteInput: true);

                return;
            }

            $fileSize = $disk->exists($outputPath) ? $disk->size($outputPath) : false;

            if ($fileSize === false || $fileSize === 0) {
                $this->recordPermanentFailure(
                    'output_missing',
                    'The audio file could not be finalized. Please try again.',
                );
                $this->cleanupFiles($outputPath, deleteInput: true);

                return;
            }

            $this->updateStatus(
                progress: 100,
                logs: ['Audio extraction complete.'],
                status: 'completed',
                extra: [
                    'filename' => $this->outputFilename(),
                    'displayFilename' => $this->displayFilename(),
                    'fileSize' => Number::fileSize($fileSize, precision: 0, maxPrecision: 2),
                    'timestamp' => now()->toISOString(),
                ],
            );
            $disk->delete($this->inputPath);
        } catch (Throwable $exception) {
            $disk->delete($outputPath);
            Log::warning('Media conversion will be retried.', [
                'job_id' => $this->jobId,
                'exception' => $exception::class,
            ]);

            throw $exception;
        }
    }

    public function failed(?Throwable $exception): void
    {
        $this->cleanupFiles('downloads/'.$this->outputFilename(), deleteInput: true);
        $this->forgetFingerprint();

        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        $this->recordPermanentFailure(
            'processor_unavailable',
            'The audio processor is temporarily unavailable. Please try again.',
        );

        Log::error('Media conversion exhausted all retries.', [
            'job_id' => $this->jobId,
            'exception' => $exception === null ? null : $exception::class,
        ]);
    }

    /**
     * @return array{duration: ?float, hasAudio: ?bool}
     */
    private function probeMedia(string $inputPath): array
    {
        $result = Process::timeout(30)->run([
            'ffprobe',
            '-v', 'error',
            '-select_streams', 'a:0',
            '-show_entries', 'stream=codec_type:format=duration',
            '-of', 'json',
            $inputPath,
        ]);

        if ($result->failed()) {
            return ['duration' => null, 'hasAudio' => null];
        }

        $probe = json_decode($result->output(), true);

        if (! is_array($probe)) {
            return ['duration' => null, 'hasAudio' => null];
        }

        $duration = (float) ($probe['format']['duration'] ?? 0);
        $streams = $probe['streams'] ?? [];

        return [
            'duration' => $duration > 0 ? $duration : null,
            'hasAudio' => is_array($streams) ? $streams !== [] : null,
        ];
    }

    /**
     * @return array<int, string>
     */
    private function ffmpegCommand(string $inputPath, string $outputPath): array
    {
        return [
            'ffmpeg',
            '-nostdin',
            '-hide_banner',
            '-loglevel', 'error',
            '-i', $inputPath,
            '-map', '0:a:0',
            '-vn',
            '-codec:a', 'libmp3lame',
            '-b:a', '320k',
            '-progress', 'pipe:1',
            '-nostats',
            '-y',
            $outputPath,
        ];
    }

    private function recordProgress(string $output, ?float $duration): void
    {
        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        if ($duration === null || ! preg_match_all('/out_time_ms=(\d+)/', $output, $matches)) {
            return;
        }

        $microseconds = (int) end($matches[1]);
        $fraction = min(1, $microseconds / ($duration * 1_000_000));
        $progress = 15 + (int) floor($fraction * 75);
        $current = Cache::get($this->cacheKey(), []);

        if ($progress > ($current['progress'] ?? 0)) {
            $this->updateStatus($progress);
        }
    }

    private function recordPermanentFailure(string $error, string $message): void
    {
        $this->forgetFingerprint();
        $this->updateStatus(
            progress: 0,
            logs: [$message],
            status: 'failed',
            extra: [
                'error' => $error,
                'message' => $message,
                'timestamp' => now()->toISOString(),
            ],
        );
    }

    private function cleanupFiles(string $outputPath, bool $deleteInput): void
    {
        $paths = [$outputPath];

        if ($deleteInput) {
            $paths[] = $this->inputPath;
        }

        Storage::disk('local')->delete($paths);
    }

    private function finishCancellation(string $outputPath): bool
    {
        if (! ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return false;
        }

        $this->cleanupFiles($outputPath, deleteInput: true);
        $this->forgetFingerprint();

        return true;
    }

    private function outputFilename(): string
    {
        return "{$this->outputBaseName()}_{$this->jobId}.mp3";
    }

    private function displayFilename(): string
    {
        return "{$this->outputBaseName()}.mp3";
    }

    private function outputBaseName(): string
    {
        $name = Str::slug(pathinfo($this->originalName, PATHINFO_FILENAME), '_') ?: 'audio';

        return Str::limit($name, 100, '');
    }

    /**
     * @param  array<int, string>  $logs
     * @param  array<string, mixed>  $extra
     */
    private function updateStatus(
        int $progress,
        array $logs = [],
        string $status = 'processing',
        array $extra = [],
    ): void {
        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        $data = Cache::get($this->cacheKey(), [
            'progress' => 0,
            'logs' => [],
            'status' => 'queued',
            'toolId' => 'vid-mp3',
        ]);

        $data['progress'] = $progress;
        $data['status'] = $status;
        $data['logs'] = array_values(array_unique(array_merge($data['logs'] ?? [], $logs)));
        $data = array_merge($data, $extra);

        $expiration = ToolResultAccess::expiration();

        if (in_array($status, ['completed', 'failed'], true)) {
            $data['expiresAt'] = $expiration->toISOString();
        }

        Cache::put($this->cacheKey(), $data, $expiration);
    }

    private function cacheKey(): string
    {
        return "tool_job_{$this->jobId}";
    }

    private function forgetFingerprint(): void
    {
        if ($this->fingerprint !== '') {
            Cache::forget("tool_vid_mp3:fingerprint:{$this->fingerprint}:320k");
        }
    }
}
