<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProcessToolRequest;
use App\Jobs\ProcessImagesJob;
use App\Jobs\ProcessPdfsJob;
use App\Jobs\VideoToMp3Job;
use App\Utils\ToolJobParticipation;
use App\Utils\ToolResultAccess;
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
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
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
        $disk = Storage::disk('local');
        $videoFingerprint = null;
        $reusedVideoJobId = null;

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
                $videoFingerprint = hash_file('sha256', $disk->path($inputPath));

                if ($videoFingerprint === false) {
                    throw new RuntimeException('The uploaded video could not be fingerprinted.');
                }

                Cache::put($this->cacheKey($jobId), [
                    'status' => 'queued',
                    'progress' => 0,
                    'logs' => ['Upload complete.', 'Waiting for the media processor...'],
                    'toolId' => $toolId,
                    'fingerprint' => $videoFingerprint,
                    'timestamp' => now()->toISOString(),
                ], ToolResultAccess::expiration());

                Cache::lock($this->videoFingerprintLockKey($videoFingerprint), 10)->block(3, function () use (&$reusedVideoJobId, $inputPath, $jobId, $videoFingerprint): void {
                    $reusedVideoJobId = $this->existingVideoMp3JobId($videoFingerprint);

                    if ($reusedVideoJobId !== null) {
                        Storage::disk('local')->delete($inputPath);
                        Cache::forget($this->cacheKey($jobId));

                        return;
                    }

                    Cache::put(
                        $this->videoFingerprintCacheKey($videoFingerprint),
                        $jobId,
                        now()->addHours(24),
                    );
                });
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

            if ($toolId !== 'vid-mp3') {
                Cache::put($this->cacheKey($jobId), [
                    'status' => 'queued',
                    'progress' => 0,
                    'logs' => ['Upload complete.', 'Waiting for the media processor...'],
                    'toolId' => $toolId,
                    'timestamp' => now()->toISOString(),
                ], ToolResultAccess::expiration());
            }

            if ($toolId === 'vid-mp3') {
                if (! is_string($inputPath) || ! $file instanceof UploadedFile) {
                    throw new RuntimeException('The uploaded video could not be queued.');
                }

                if ($reusedVideoJobId === null) {
                    VideoToMp3Job::dispatch(
                        $jobId,
                        $inputPath,
                        $file->getClientOriginalName(),
                        $videoFingerprint,
                    );
                }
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

            if (is_string($videoFingerprint)) {
                Cache::forget($this->videoFingerprintCacheKey($videoFingerprint));
            }

            Cache::forget($this->cacheKey($jobId));
            Log::warning('Unable to queue media conversion.', [
                'job_id' => $jobId,
                'exception' => $exception::class,
            ]);

            return back()->withErrors([
                'files' => 'The files could not be queued. Please try again.',
            ]);
        }

        $resultJobId = $reusedVideoJobId ?? $jobId;
        ToolJobParticipation::join($resultJobId, $request->session()->getId());

        return to_route('tool.result', [
            'toolId' => $toolId,
            'jobId' => $resultJobId,
        ])->with('jobId', $resultJobId);
    }

    public function status(string $jobId): JsonResponse
    {
        $data = Cache::get($this->cacheKey($jobId));

        if (! is_array($data)) {
            return response()->json([
                'status' => 'failed',
                'progress' => 0,
                'logs' => [],
                'error' => 'expired_or_missing',
                'message' => 'This result has expired or is no longer available.',
            ], 404);
        }

        if (ToolResultAccess::hasExpired($data)) {
            ToolResultAccess::expireToolJob($jobId, $data);

            return response()->json([
                'status' => 'failed',
                'progress' => 0,
                'logs' => [],
                'error' => 'expired',
                'message' => 'This result has expired. Start the utility again to create a new one.',
            ], 410);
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

        if (is_array($data) && ToolResultAccess::hasExpired($data)) {
            ToolResultAccess::expireToolJob($jobId, $data);
            abort(410, 'This result has expired.');
        }

        abort_unless(
            is_array($data)
                && ($data['status'] ?? null) === 'completed'
                && is_string($path)
                && Storage::disk('local')->exists($path),
            404,
        );

        $response = response()->file(Storage::disk('local')->path($path), [
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
        ]);

        if (pathinfo($path, PATHINFO_EXTENSION) === 'pdf') {
            $displayFilename = is_string($data['displayFilename'] ?? null)
                ? $data['displayFilename']
                : basename($path);

            $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_INLINE, $displayFilename);
        }

        return $response;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function downloadUrl(string $jobId, array $data): ?string
    {
        $filename = $data['filename'] ?? null;

        if (($data['status'] ?? null) !== 'completed'
            || ToolResultAccess::hasExpired($data)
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

    private function existingVideoMp3JobId(string $fingerprint): ?string
    {
        $cacheKey = $this->videoFingerprintCacheKey($fingerprint);
        $existingJobId = Cache::get($cacheKey);

        if (! is_string($existingJobId)) {
            return null;
        }

        $data = Cache::get($this->cacheKey($existingJobId));

        if (! is_array($data)) {
            Cache::forget($cacheKey);

            return null;
        }

        if (ToolResultAccess::hasExpired($data)) {
            ToolResultAccess::expireToolJob($existingJobId, $data);

            return null;
        }

        $status = $data['status'] ?? null;
        $isActive = in_array($status, ['queued', 'processing'], true);
        $hasCompletedFile = $status === 'completed'
            && is_string($data['filename'] ?? null)
            && Storage::disk('local')->exists('downloads/'.$data['filename']);

        if (! $isActive && ! $hasCompletedFile) {
            Cache::forget($cacheKey);

            return null;
        }

        return $existingJobId;
    }

    private function videoFingerprintCacheKey(string $fingerprint): string
    {
        return "tool_vid_mp3:fingerprint:{$fingerprint}:320k";
    }

    private function videoFingerprintLockKey(string $fingerprint): string
    {
        return "tool_vid_mp3:lock:{$fingerprint}:320k";
    }
}
