<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProcessToolRequest;
use App\Jobs\ProcessImagesJob;
use App\Jobs\ProcessPdfsJob;
use App\Jobs\VideoToMp3Job;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class ToolController extends Controller
{
    public function __invoke(ProcessToolRequest $request, string $toolId): RedirectResponse
    {
        $files = $request->file('files');

        if (! is_array($files) || $files === []) {
            return back()->withErrors(['files' => 'Please upload at least one file.']);
        }

        $jobId = (string) Str::ulid();
        $storedPaths = [];
        $inputs = [];
        $inputPath = null;
        $file = null;

        try {
            if ($toolId === 'vid-mp3') {
                $file = $files[0];

                if (! $file instanceof UploadedFile) {
                    throw new RuntimeException('The uploaded video is invalid.');
                }

                $inputPath = $file->storeAs(
                    'tool-uploads',
                    "{$jobId}.".($file->extension() ?: 'mp4'),
                    'local',
                );

                if ($inputPath === false) {
                    throw new RuntimeException('The uploaded video could not be stored.');
                }

                $storedPaths[] = $inputPath;
            } else {
                foreach ($files as $index => $file) {
                    if (! $file instanceof UploadedFile) {
                        throw new RuntimeException('An uploaded file is invalid.');
                    }

                    $fallbackExtension = $toolId === 'pdf-merge' ? 'pdf' : 'png';
                    $path = $file->storeAs(
                        "tool-uploads/{$jobId}",
                        "{$index}.".($file->extension() ?: $fallbackExtension),
                        'local',
                    );

                    if ($path === false) {
                        throw new RuntimeException('An uploaded file could not be stored.');
                    }

                    $storedPaths[] = $path;
                    $inputs[] = [
                        'path' => $path,
                        'name' => $file->getClientOriginalName(),
                    ];
                }
            }

            Cache::put($this->cacheKey($jobId), [
                'status' => 'queued',
                'progress' => 0,
                'logs' => ['Upload complete.', 'Waiting for the media processor...'],
                'toolId' => $toolId,
                'timestamp' => now()->toISOString(),
            ], now()->addHour());

            if ($toolId === 'vid-mp3') {
                if (! is_string($inputPath) || ! $file instanceof UploadedFile) {
                    throw new RuntimeException('The uploaded video could not be queued.');
                }

                VideoToMp3Job::dispatch($jobId, $inputPath, $file->getClientOriginalName());
            } elseif ($toolId === 'pdf-merge') {
                ProcessPdfsJob::dispatch(
                    $jobId,
                    $inputs,
                    $request->validated('options'),
                );
            } else {
                ProcessImagesJob::dispatch(
                    $jobId,
                    $toolId,
                    $inputs,
                    $request->validated('options'),
                );
            }
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($storedPaths);
            Storage::disk('local')->deleteDirectory("tool-uploads/{$jobId}");

            Cache::forget($this->cacheKey($jobId));
            Log::warning('Unable to queue media conversion.', [
                'job_id' => $jobId,
                'exception' => $exception::class,
            ]);

            return back()->withErrors([
                'files' => 'The files could not be queued. Please try again.',
            ]);
        }

        return back()->with('jobId', $jobId);
    }

    public function status(string $jobId): JsonResponse
    {
        $data = Cache::get($this->cacheKey($jobId));

        if (! is_array($data)) {
            return response()->json([
                'status' => 'failed',
                'progress' => 0,
                'logs' => [],
                'error' => 'not_found',
                'message' => 'This conversion has expired or could not be found.',
            ], 404);
        }

        $data['downloadUrl'] = $this->downloadUrl($jobId, $data);

        return response()->json($data);
    }

    public function progress(string $jobId): JsonResponse
    {
        return $this->status($jobId);
    }

    public function file(string $jobId): BinaryFileResponse
    {
        $data = Cache::get($this->cacheKey($jobId));
        $filename = is_array($data) ? ($data['filename'] ?? null) : null;
        $path = is_string($filename) ? "downloads/{$filename}" : null;

        abort_unless(
            is_array($data)
                && ($data['status'] ?? null) === 'completed'
                && is_string($path)
                && Storage::disk('local')->exists($path),
            404,
        );

        return response()->file(Storage::disk('local')->path($path), [
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function downloadUrl(string $jobId, array $data): ?string
    {
        $filename = $data['filename'] ?? null;

        if (($data['status'] ?? null) !== 'completed'
            || ! is_string($filename)
            || ! Storage::disk('local')->exists("downloads/{$filename}")) {
            return null;
        }

        return URL::temporarySignedRoute(
            'tools.file',
            now()->addHour(),
            ['jobId' => $jobId],
            absolute: false,
        );
    }

    private function cacheKey(string $jobId): string
    {
        return "tool_job_{$jobId}";
    }
}
