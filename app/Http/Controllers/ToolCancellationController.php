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

class ToolCancellationController extends Controller
{
    public function __invoke(Request $request, string $toolId, string $jobId): RedirectResponse
    {
        $cacheKey = "tool_job_{$jobId}";
        $data = Cache::get($cacheKey);

        abort_unless(
            is_array($data) && ($data['toolId'] ?? null) === $toolId,
            404,
        );

        $participation = ToolJobParticipation::leave($jobId, $request->session()->getId());
        abort_unless($participation['tracked'] && $participation['wasParticipant'], 404);

        if ($participation['remaining'] > 0) {
            return to_route('tool.show', ['toolId' => $toolId])
                ->with('status', 'You stopped waiting. Shared processing will continue.');
        }

        ToolJobCancellation::request($jobId);
        $expiration = ToolResultAccess::expiration();
        $data['status'] = 'cancelled';
        $data['progress'] = 0;
        $data['message'] = 'Processing was cancelled.';
        $data['logs'] = array_values(array_unique(array_merge(
            $data['logs'] ?? [],
            ['Processing cancelled by the user.'],
        )));
        $data['timestamp'] = now()->toISOString();
        $data['expiresAt'] = $expiration->toISOString();
        unset($data['downloadUrl'], $data['fileSize'], $data['filename']);

        Cache::put($cacheKey, $data, $expiration);
        $this->deleteJobFiles($jobId);

        return to_route('tool.show', ['toolId' => $toolId])
            ->with('status', 'Processing cancelled.');
    }

    private function deleteJobFiles(string $jobId): void
    {
        $disk = Storage::disk('local');
        $disk->deleteDirectory("tool-uploads/{$jobId}");
        $disk->deleteDirectory("tool-work/{$jobId}");
        $disk->delete(array_values(array_filter(
            $disk->files('tool-uploads'),
            fn (string $path): bool => Str::startsWith(basename($path), "{$jobId}."),
        )));
        $disk->delete(array_values(array_filter(
            $disk->files('downloads'),
            fn (string $path): bool => Str::contains(basename($path), $jobId),
        )));
    }
}
