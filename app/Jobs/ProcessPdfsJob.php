<?php

namespace App\Jobs;

use App\Utils\PdfProcessor;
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

class ProcessPdfsJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 600;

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
        public array $inputs,
        public array $options,
    ) {}

    public function handle(PdfProcessor $processor): void
    {
        $disk = Storage::disk('local');
        $workDirectory = "tool-work/{$this->jobId}";
        $outputPath = $this->outputPath();

        try {
            if ($this->finishCancellation($workDirectory, $outputPath)) {
                return;
            }

            foreach ($this->inputs as $input) {
                if (! $disk->exists($input['path'])) {
                    throw new RuntimeException('A source PDF is unavailable.');
                }
            }

            $disk->makeDirectory($workDirectory);
            $disk->makeDirectory('downloads');
            $mode = $this->options['mergeSplit']['mode'];
            $this->updateStatus(10, [$mode === 'merge' ? 'Preparing PDFs for merging...' : 'Reading PDF pages...']);

            if ($mode === 'merge') {
                $processor->merge(
                    array_map(fn (array $input): string => $disk->path($input['path']), $this->inputs),
                    $disk->path($outputPath),
                );

                if ($this->finishCancellation($workDirectory, $outputPath)) {
                    return;
                }

                $this->updateStatus(85, ['PDFs merged successfully.']);
            } else {
                $entries = $processor->split(
                    $disk->path($this->inputs[0]['path']),
                    $disk->path($workDirectory),
                    $this->options['mergeSplit']['splitMethod'],
                    $this->options['mergeSplit']['pageRanges'] ?? null,
                );

                if ($this->finishCancellation($workDirectory, $outputPath)) {
                    return;
                }

                $this->updateStatus(80, ['PDF pages split successfully.']);
                $this->createArchive($entries, $disk->path($outputPath));
            }

            $size = $disk->exists($outputPath) ? $disk->size($outputPath) : false;

            if ($size === false || $size === 0) {
                throw new RuntimeException('The PDF processor did not produce an output file.');
            }

            if ($this->finishCancellation($workDirectory, $outputPath)) {
                return;
            }

            $this->updateStatus(
                progress: 100,
                logs: [$mode === 'merge' ? 'PDF merge complete.' : 'PDF split complete.'],
                status: 'completed',
                extra: [
                    'filename' => basename($outputPath),
                    'displayFilename' => $this->displayFilename(),
                    'fileSize' => Number::fileSize($size, precision: 0, maxPrecision: 2),
                    'previewType' => $mode === 'merge' ? 'pdf' : 'archive',
                    'timestamp' => now()->toISOString(),
                ],
            );
            $this->cleanupInputs();
            $disk->deleteDirectory($workDirectory);
        } catch (RuntimeException $exception) {
            Log::warning('PDF processing failed.', [
                'job_id' => $this->jobId,
                'exception' => $exception::class,
            ]);
            $disk->delete($outputPath);
            $disk->deleteDirectory($workDirectory);
            $this->cleanupInputs();
            $this->recordFailure(
                'pdf_processing_failed',
                'The PDF could not be processed. Check that it is valid and not password protected.',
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
            'The PDF processor is temporarily unavailable. Please try again.',
        );

        Log::error('PDF processing exhausted all retries.', [
            'job_id' => $this->jobId,
            'exception' => $exception === null ? null : $exception::class,
        ]);
    }

    private function outputPath(): string
    {
        if ($this->options['mergeSplit']['mode'] === 'merge') {
            return "downloads/merged_document_{$this->jobId}.pdf";
        }

        $name = Str::slug(pathinfo($this->inputs[0]['name'], PATHINFO_FILENAME), '_') ?: 'document';

        return "downloads/{$name}_split_{$this->jobId}.zip";
    }

    private function displayFilename(): string
    {
        if ($this->options['mergeSplit']['mode'] === 'merge') {
            return 'merged_document.pdf';
        }

        $name = Str::slug(pathinfo($this->inputs[0]['name'], PATHINFO_FILENAME), '_') ?: 'document';

        return "{$name}_split.zip";
    }

    /**
     * @param  array<int, array{name: string, path: string}>  $entries
     */
    private function createArchive(array $entries, string $outputPath): void
    {
        if ($entries === []) {
            throw new RuntimeException('No split PDF files were produced.');
        }

        $archive = new ZipArchive;

        if ($archive->open($outputPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('The split PDF archive could not be created.');
        }

        try {
            foreach ($entries as $entry) {
                if (! $archive->addFile($entry['path'], $entry['name'])) {
                    throw new RuntimeException('A split PDF could not be added to the archive.');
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
            'toolId' => 'pdf-merge',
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
