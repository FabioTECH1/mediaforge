<?php

namespace App\Jobs;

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
    ) {}

    public function handle(): void
    {
        $disk = Storage::disk('local');
        $outputPath = 'downloads/'.$this->outputFilename();

        try {
            if (! $disk->exists($this->inputPath)) {
                throw new RuntimeException('The source video is unavailable.');
            }

            $disk->makeDirectory('downloads');
            $inputAbsolutePath = $disk->path($this->inputPath);
            $outputAbsolutePath = $disk->path($outputPath);
            $duration = $this->probeDuration($inputAbsolutePath);

            $this->updateStatus(
                progress: 15,
                logs: ['Extracting the audio track...'],
            );

            $result = Process::timeout($this->timeout)->run(
                $this->ffmpegCommand($inputAbsolutePath, $outputAbsolutePath),
                function (string $type, string $output) use ($duration): void {
                    $this->recordProgress($output, $duration);
                },
            );

            $this->recordProgress($result->output(), $duration);

            if ($result->failed()) {
                Log::warning('FFmpeg could not extract audio.', [
                    'job_id' => $this->jobId,
                    'exit_code' => $result->exitCode(),
                ]);

                $this->recordPermanentFailure(
                    'conversion_failed',
                    'Audio could not be extracted. The video may be damaged or may not contain an audio track.',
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
                    'fileSize' => Number::fileSize($fileSize),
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
        $this->recordPermanentFailure(
            'processor_unavailable',
            'The audio processor is temporarily unavailable. Please try again.',
        );

        Log::error('Media conversion exhausted all retries.', [
            'job_id' => $this->jobId,
            'exception' => $exception === null ? null : $exception::class,
        ]);
    }

    private function probeDuration(string $inputPath): ?float
    {
        $result = Process::timeout(30)->run([
            'ffprobe',
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            $inputPath,
        ]);

        if ($result->failed()) {
            return null;
        }

        $duration = (float) trim($result->output());

        return $duration > 0 ? $duration : null;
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
            '-map', '0:a:0?',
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

    private function outputFilename(): string
    {
        $name = Str::slug(pathinfo($this->originalName, PATHINFO_FILENAME), '_') ?: 'audio';

        return "{$name}_{$this->jobId}.mp3";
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

        Cache::put($this->cacheKey(), $data, now()->addHour());
    }

    private function cacheKey(): string
    {
        return "tool_job_{$this->jobId}";
    }
}
