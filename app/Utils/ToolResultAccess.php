<?php

namespace App\Utils;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Throwable;

final class ToolResultAccess
{
    public static function expiration(): Carbon
    {
        return now()->addMinutes(max(1, (int) config('mediaforge.tool_result_ttl_minutes', 60)));
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function hasExpired(array $data): bool
    {
        $expiresAt = $data['expiresAt'] ?? null;

        if (! is_string($expiresAt) || trim($expiresAt) === '') {
            return false;
        }

        try {
            return now()->greaterThanOrEqualTo(Carbon::parse($expiresAt));
        } catch (Throwable) {
            return true;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function expireToolJob(string $jobId, array $data): void
    {
        $disk = Storage::disk('local');
        $filename = $data['filename'] ?? null;

        if (is_string($filename) && $filename !== '') {
            $disk->delete("downloads/{$filename}");
        }

        $disk->deleteDirectory("tool-uploads/{$jobId}");
        $disk->deleteDirectory("tool-work/{$jobId}");
        $disk->delete(array_values(array_filter(
            $disk->files('tool-uploads'),
            fn (string $path): bool => str_starts_with(basename($path), "{$jobId}."),
        )));

        Cache::forget("tool_job_{$jobId}");
        Cache::forget("tool_job_participants_{$jobId}");
        Cache::forget("tool_job_cancelled_{$jobId}");

        if (is_string($data['fingerprint'] ?? null) && $data['fingerprint'] !== '') {
            Cache::forget("tool_vid_mp3:fingerprint:{$data['fingerprint']}:320k");
        }
    }
}
