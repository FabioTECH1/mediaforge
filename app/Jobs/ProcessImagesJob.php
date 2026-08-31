<?php

namespace App\Jobs;

use App\Utils\ImageProcessor;
use App\Utils\ToolJobCancellation;
use App\Utils\ToolResultAccess;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Number;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;
use ZipArchive;

class ProcessImagesJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 120;

    public int $tries = 2;

    /**
     * @var array<int, int>
     */
    public array $backoff = [5, 15];

    /**
     * @param  array<int, array{path: string, name: string}>  $inputs
     * @param  array<string, mixed>  $options
     */
    public function __construct(
        public string $jobId,
        public string $toolId,
        public array $inputs,
        public array $options,
    ) {}

    public function handle(ImageProcessor $processor): void
    {
        $disk = Storage::disk('local');
        $workDirectory = "tool-work/{$this->jobId}";
        $outputPath = $this->outputPath();

        try {
            if ($this->finishCancellation($workDirectory, $outputPath)) {
                return;
            }

            $disk->makeDirectory($workDirectory);
            $disk->makeDirectory('downloads');
            $this->updateStatus(10, ['Preparing images...']);
            $entries = [];

            foreach ($this->inputs as $index => $input) {
                if (! $disk->exists($input['path'])) {
                    throw new RuntimeException('A source image is unavailable.');
                }

                $format = $this->outputFormat($processor, $disk->path($input['path']));
                $entryName = $this->entryName($input['name'], $format, $entries);
                $workPath = "{$workDirectory}/{$entryName}";
                $this->processImage(
                    $processor,
                    $disk->path($input['path']),
                    $disk->path($workPath),
                );

                if ($this->finishCancellation($workDirectory, $outputPath)) {
                    return;
                }

                $entries[] = ['name' => $entryName, 'path' => $workPath];
                $progress = 10 + (int) floor((($index + 1) / count($this->inputs)) * 70);
                $this->updateStatus($progress, ["Processed {$entryName}."]);
            }

            if (count($entries) === 1) {
                if (! $disk->move($entries[0]['path'], $outputPath)) {
                    throw new RuntimeException('The processed image could not be finalized.');
                }
            } else {
                $this->createArchive($entries, $disk->path($outputPath));
            }

            $size = $disk->exists($outputPath) ? $disk->size($outputPath) : false;

            if ($size === false || $size === 0) {
                throw new RuntimeException('The image processor did not produce an output file.');
            }

            if ($this->finishCancellation($workDirectory, $outputPath)) {
                return;
            }

            $this->updateStatus(
                progress: 100,
                logs: ['Image processing complete.'],
                status: 'completed',
                extra: [
                    'filename' => basename($outputPath),
                    'displayFilename' => $this->displayFilename(),
                    'fileSize' => Number::fileSize($size, precision: 0, maxPrecision: 2),
                    'previewType' => count($entries) > 1
                        ? 'archive'
                        : (pathinfo($outputPath, PATHINFO_EXTENSION) === 'ico' ? 'file' : 'image'),
                    'timestamp' => now()->toISOString(),
                ],
            );
            $this->cleanupInputs();
            $disk->deleteDirectory($workDirectory);
        } catch (RuntimeException $exception) {
            Log::warning('Image processing failed.', [
                'job_id' => $this->jobId,
                'exception' => $exception::class,
            ]);
            $disk->delete($outputPath);
            $disk->deleteDirectory($workDirectory);
            $this->cleanupInputs();
            $this->recordFailure(
                'image_processing_failed',
                'One or more images could not be processed. Please try different files.',
            );
        } catch (Throwable $exception) {
            $disk->delete($outputPath);
            $disk->deleteDirectory($workDirectory);

            throw $exception;
        }
    }

    public function failed(?Throwable $exception): void
    {
        $disk = Storage::disk('local');
        $disk->delete($this->outputPath());
        $disk->deleteDirectory("tool-work/{$this->jobId}");
        $this->cleanupInputs();

        if (ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return;
        }

        $this->recordFailure(
            'processor_unavailable',
            'The image processor is temporarily unavailable. Please try again.',
        );

        Log::error('Image processing exhausted all retries.', [
            'job_id' => $this->jobId,
            'exception' => $exception === null ? null : $exception::class,
        ]);
    }

    private function processImage(ImageProcessor $processor, string $inputPath, string $outputPath): void
    {
        if ($this->toolId === 'img-convert') {
            $options = $this->options['converter'];
            $processor->convert(
                $inputPath,
                $outputPath,
                $options['format'],
                $options['maintainTransparency'],
                $options['icoSizes'] ?? [],
            );

            return;
        }

        $options = $this->options['compressor'];
        $targetSize = $options['targetSizeMB'] ?? null;
        $processor->compress(
            $inputPath,
            $outputPath,
            $options['compressionLevel'],
            $targetSize === null || $targetSize === '' ? null : (float) $targetSize,
        );
    }

    private function outputFormat(ImageProcessor $processor, string $inputPath): string
    {
        return $this->toolId === 'img-convert'
            ? $this->options['converter']['format']
            : $processor->format($inputPath);
    }

    private function outputPath(): string
    {
        if (count($this->inputs) > 1) {
            $prefix = $this->toolId === 'img-convert' ? 'converted' : 'compressed';

            return "downloads/{$prefix}_images_{$this->jobId}.zip";
        }

        $input = $this->inputs[0];
        $format = $this->toolId === 'img-convert'
            ? $this->options['converter']['format']
            : strtolower(pathinfo($input['path'], PATHINFO_EXTENSION));
        $format = $format === 'jpeg' ? 'jpg' : $format;
        $name = Str::slug(pathinfo($input['name'], PATHINFO_FILENAME), '_') ?: 'image';
        $suffix = $this->toolId === 'img-compress' ? '_compressed' : '';

        return "downloads/{$name}{$suffix}_{$this->jobId}.{$format}";
    }

    private function displayFilename(): string
    {
        if (count($this->inputs) > 1) {
            return $this->toolId === 'img-convert'
                ? 'converted_images.zip'
                : 'compressed_images.zip';
        }

        $input = $this->inputs[0];
        $format = $this->toolId === 'img-convert'
            ? $this->options['converter']['format']
            : strtolower(pathinfo($input['path'], PATHINFO_EXTENSION));
        $format = $format === 'jpeg' ? 'jpg' : $format;
        $name = Str::slug(pathinfo($input['name'], PATHINFO_FILENAME), '_') ?: 'image';
        $suffix = $this->toolId === 'img-compress' ? '_compressed' : '';

        return "{$name}{$suffix}.{$format}";
    }

    /**
     * @param  array<int, array{name: string, path: string}>  $entries
     */
    private function entryName(string $originalName, string $format, array $entries): string
    {
        $baseName = Str::slug(pathinfo($originalName, PATHINFO_FILENAME), '_') ?: 'image';
        $candidate = "{$baseName}.{$format}";
        $existing = array_column($entries, 'name');
        $counter = 2;

        while (in_array($candidate, $existing, true)) {
            $candidate = "{$baseName}_{$counter}.{$format}";
            $counter++;
        }

        return $candidate;
    }

    /**
     * @param  array<int, array{name: string, path: string}>  $entries
     */
    private function createArchive(array $entries, string $outputPath): void
    {
        $archive = new ZipArchive;

        if ($archive->open($outputPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('The image archive could not be created.');
        }

        try {
            foreach ($entries as $entry) {
                if (! $archive->addFile(Storage::disk('local')->path($entry['path']), $entry['name'])) {
                    throw new RuntimeException('A processed image could not be added to the archive.');
                }
            }
        } finally {
            $archive->close();
        }
    }

    private function cleanupInputs(): void
    {
        $disk = Storage::disk('local');
        $disk->delete(array_column($this->inputs, 'path'));
        $disk->deleteDirectory("tool-uploads/{$this->jobId}");
    }

    private function finishCancellation(string $workDirectory, string $outputPath): bool
    {
        if (! ToolJobCancellation::hasBeenRequested($this->jobId)) {
            return false;
        }

        $disk = Storage::disk('local');
        $disk->delete($outputPath);
        $disk->deleteDirectory($workDirectory);
        $this->cleanupInputs();

        return true;
    }

    private function recordFailure(string $error, string $message): void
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
            'toolId' => $this->toolId,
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
}
