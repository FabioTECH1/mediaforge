<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreDownloadRequest;
use App\Jobs\DownloadVideoJob;
use App\Utils\PlatformDetector;
use App\Utils\StatusMessages;
use App\Utils\ToolJobParticipation;
use App\Utils\ToolResultAccess;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class DownloadController extends Controller
{
    public function store(StoreDownloadRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $url = $validated['url'];
        $quality = $validated['quality'] ?? '1080p';
        $fingerprint = hash('sha256', $url.'|'.$quality);

        try {
            return Cache::lock("download:dispatch:{$fingerprint}", 10)->block(3, function () use ($url, $quality, $fingerprint): JsonResponse {
                $existingResponse = $this->existingDownloadResponse($fingerprint);

                if ($existingResponse !== null) {
                    return $existingResponse;
                }

                $jobId = (string) Str::ulid();
                $detection = PlatformDetector::detect($url);
                $initialData = [
                    'status' => 'queued',
                    'progress' => 0,
                    'message' => StatusMessages::getHumanMessage('queued'),
                    'logs' => [[
                        'message' => StatusMessages::getLogMessage('queued'),
                        'timestamp' => now()->toISOString(),
                        'level' => 'info',
                    ]],
                    'platform' => $detection['name'],
                    'fingerprint' => $fingerprint,
                    'timestamp' => now()->toISOString(),
                ];

                Cache::put("download:{$jobId}", $initialData, now()->addHours(24));
                Cache::put("download:{$jobId}:logs", $initialData['logs'], now()->addHours(24));
                Cache::put("download:fingerprint:{$fingerprint}", $jobId, now()->addHours(24));

                try {
                    DownloadVideoJob::dispatch($url, $jobId, $quality, $fingerprint);
                } catch (Throwable $exception) {
                    Cache::forget("download:fingerprint:{$fingerprint}");
                    Cache::put("download:{$jobId}", [
                        ...$initialData,
                        'status' => 'failed',
                        'message' => 'The media queue is temporarily unavailable. Please try again shortly.',
                        'error' => 'queue_unavailable',
                    ], now()->addMinutes(10));

                    Log::error('Unable to dispatch media download', [
                        'jobId' => $jobId,
                        'error' => $exception->getMessage(),
                    ]);

                    return response()->json([
                        'status' => 'failed',
                        'message' => 'The media queue is temporarily unavailable. Please try again shortly.',
                        'error' => 'queue_unavailable',
                    ], 503);
                }

                return response()->json([
                    'jobId' => $jobId,
                    'cancelToken' => $this->cancellationToken($jobId),
                    'status' => 'queued',
                    'message' => StatusMessages::getHumanMessage('queued'),
                    'platform' => $detection['name'],
                ], 202);
            });
        } catch (LockTimeoutException) {
            return response()->json([
                'status' => 'failed',
                'message' => 'This media request is already being prepared. Please try again.',
                'error' => 'request_busy',
            ], 409);
        }
    }

    public function status(string $jobId): JsonResponse
    {
        $data = Cache::get("download:{$jobId}");

        if (! is_array($data)) {
            return response()->json([
                'status' => 'failed',
                'progress' => 0,
                'message' => 'Job not found or expired',
                'logs' => [],
                'error' => 'not_found',
            ], 404);
        }

        if (ToolResultAccess::hasExpired($data)) {
            $this->expireDownload($jobId, $data);

            return response()->json([
                'status' => 'failed',
                'progress' => 0,
                'message' => 'This download has expired. Start again to prepare a new copy.',
                'logs' => [],
                'error' => 'expired',
            ], 410);
        }

        return response()->json([
            'status' => $data['status'],
            'progress' => $data['progress'] ?? 0,
            'message' => $data['message'],
            'platform' => $data['platform'] ?? 'Unknown',
            'downloadUrl' => $this->temporaryDownloadUrl($jobId, $data),
            'filename' => $data['filename'] ?? null,
            'downloadName' => $this->downloadName($jobId, $data),
            'fileSize' => $data['fileSize'] ?? null,
            'expiresAt' => $data['expiresAt'] ?? null,
            'logs' => $data['logs'] ?? [],
            'error' => $data['error'] ?? null,
            'timestamp' => $data['timestamp'],
        ]);
    }

    public function progress(string $jobId): JsonResponse
    {
        return $this->status($jobId);
    }

    public function file(string $jobId): BinaryFileResponse
    {
        $data = Cache::get("download:{$jobId}");
        $filename = is_array($data) ? ($data['filename'] ?? null) : null;

        if (is_array($data) && ToolResultAccess::hasExpired($data)) {
            $this->expireDownload($jobId, $data);
            abort(410, 'This download has expired.');
        }

        abort_unless(
            is_string($filename)
            && ($data['status'] ?? null) === 'completed'
            && Storage::disk('local')->exists("downloads/{$filename}"),
            404,
        );

        return response()->file(Storage::disk('local')->path("downloads/{$filename}"), [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function existingDownloadResponse(string $fingerprint): ?JsonResponse
    {
        $jobId = Cache::get("download:fingerprint:{$fingerprint}");

        if (! is_string($jobId)) {
            return null;
        }

        $data = Cache::get("download:{$jobId}");

        if (! is_array($data)) {
            Cache::forget("download:fingerprint:{$fingerprint}");

            return null;
        }

        if (ToolResultAccess::hasExpired($data)) {
            $this->expireDownload($jobId, $data);

            return null;
        }

        $status = $data['status'] ?? 'queued';
        $isActive = in_array($status, ['queued', 'processing', 'downloading', 'processing_video', 'moving_file', 'generating_url'], true);
        $hasCompletedFile = $status === 'completed'
            && is_string($data['filename'] ?? null)
            && Storage::disk('local')->exists('downloads/'.$data['filename']);

        if (! $isActive && ! $hasCompletedFile) {
            Cache::forget("download:fingerprint:{$fingerprint}");

            return null;
        }

        return response()->json([
            'jobId' => $jobId,
            'cancelToken' => $this->cancellationToken($jobId),
            'status' => $status,
            'message' => $data['message'] ?? StatusMessages::getHumanMessage($status),
            'platform' => $data['platform'] ?? 'Unknown',
            'downloadUrl' => $this->temporaryDownloadUrl($jobId, $data),
            'filename' => $data['filename'] ?? null,
            'downloadName' => $this->downloadName($jobId, $data),
            'fileSize' => $data['fileSize'] ?? null,
            'expiresAt' => $data['expiresAt'] ?? null,
        ], $hasCompletedFile ? 200 : 202);
    }

    /** @param array<string, mixed> $data */
    private function temporaryDownloadUrl(string $jobId, array $data): ?string
    {
        if (($data['status'] ?? null) !== 'completed' || ! is_string($data['filename'] ?? null)) {
            return null;
        }

        if (! Storage::disk('local')->exists('downloads/'.$data['filename'])) {
            return null;
        }

        return URL::temporarySignedRoute(
            'api.download.file',
            now()->addHour(),
            ['jobId' => $jobId],
            absolute: false,
        );
    }

    /** @param array<string, mixed> $data */
    private function downloadName(string $jobId, array $data): ?string
    {
        if (is_string($data['downloadName'] ?? null) && trim($data['downloadName']) !== '') {
            return $data['downloadName'];
        }

        if (! is_string($data['filename'] ?? null) || trim($data['filename']) === '') {
            return null;
        }

        $filename = $data['filename'];
        $extension = Str::lower(pathinfo($filename, PATHINFO_EXTENSION));
        $stem = pathinfo($filename, PATHINFO_FILENAME);
        $jobPrefix = substr($jobId, 0, 26).'_';

        if (str_starts_with($stem, $jobPrefix)) {
            $stem = substr($stem, strlen($jobPrefix));
            $stem = Str::beforeLast($stem, '_');
        }

        $title = Str::of($stem)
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

    /** @param array<string, mixed> $data */
    private function expireDownload(string $jobId, array $data): void
    {
        $filename = $data['filename'] ?? null;

        if (is_string($filename) && $filename !== '') {
            Storage::disk('local')->delete("downloads/{$filename}");
        }

        Cache::forget("download:{$jobId}");
        Cache::forget("download:{$jobId}:logs");
        Cache::forget("tool_job_participants_{$jobId}");
        Cache::forget("tool_job_cancelled_{$jobId}");

        if (is_string($data['fingerprint'] ?? null)) {
            Cache::forget('download:fingerprint:'.$data['fingerprint']);
        }
    }

    private function cancellationToken(string $jobId): string
    {
        $token = Str::random(64);
        ToolJobParticipation::join($jobId, $token);

        return $token;
    }
}
