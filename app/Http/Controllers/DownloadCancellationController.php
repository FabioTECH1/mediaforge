<?php

namespace App\Http\Controllers;

use App\Utils\ToolJobCancellation;
use App\Utils\ToolJobParticipation;
use App\Utils\ToolResultAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DownloadCancellationController extends Controller
{
    public function __invoke(Request $request, string $jobId): RedirectResponse
    {
        $cacheKey = "download:{$jobId}";
        $data = Cache::get($cacheKey);

        abort_unless(is_array($data), 404);

        if (in_array($data['status'] ?? null, ['completed', 'failed', 'cancelled'], true)) {
            return to_route('home');
        }

        $cancelToken = $request->string('cancelToken')->toString();
        abort_if($cancelToken === '', 404);
        $participation = ToolJobParticipation::leave($jobId, $cancelToken);
        abort_unless($participation['tracked'] && $participation['wasParticipant'], 404);

        if ($participation['remaining'] > 0) {
            return to_route('home')
                ->with('status', 'You stopped waiting. Shared downloading will continue.');
        }

        ToolJobCancellation::request($jobId);
        $expiration = ToolResultAccess::expiration();
        $data['status'] = 'cancelled';
        $data['progress'] = 0;
        $data['message'] = 'Download cancelled.';
        $data['error'] = 'cancelled';
        $data['timestamp'] = now()->toISOString();
        $data['expiresAt'] = $expiration->toISOString();
        $data['logs'] = array_values(array_merge(
            $data['logs'] ?? [],
            [[
                'message' => 'Download cancelled by the user.',
                'timestamp' => now()->toISOString(),
                'level' => 'info',
            ]],
        ));
        unset($data['downloadUrl'], $data['fileSize'], $data['filename'], $data['downloadName']);

        Cache::put($cacheKey, $data, $expiration);
        Cache::forget("download:{$jobId}:logs");
        $this->forgetFingerprint($data);
        $this->deleteDownloadFiles($jobId);

        return to_route('home')->with('status', 'Download cancelled.');
    }

    /** @param array<string, mixed> $data */
    private function forgetFingerprint(array $data): void
    {
        if (is_string($data['fingerprint'] ?? null)) {
            Cache::forget('download:fingerprint:'.$data['fingerprint']);
        }
    }

    private function deleteDownloadFiles(string $jobId): void
    {
        $disk = Storage::disk('local');
        $prefix = substr($jobId, 0, 26).'_';

        $disk->delete(array_values(array_filter(
            $disk->files('downloads'),
            fn (string $path): bool => Str::startsWith(basename($path), $prefix),
        )));
    }
}
