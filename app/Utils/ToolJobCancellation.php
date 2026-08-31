<?php

namespace App\Utils;

use Illuminate\Support\Facades\Cache;

class ToolJobCancellation
{
    public static function request(string $jobId): void
    {
        Cache::put(self::cacheKey($jobId), true, ToolResultAccess::expiration());
    }

    public static function hasBeenRequested(string $jobId): bool
    {
        return Cache::has(self::cacheKey($jobId));
    }

    private static function cacheKey(string $jobId): string
    {
        return "tool_job_cancelled_{$jobId}";
    }
}
