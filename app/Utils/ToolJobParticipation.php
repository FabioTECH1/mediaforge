<?php

namespace App\Utils;

use Illuminate\Support\Facades\Cache;

class ToolJobParticipation
{
    public static function join(string $jobId, string $sessionId): void
    {
        Cache::lock(self::lockKey($jobId), 5)->block(2, function () use ($jobId, $sessionId): void {
            $participants = Cache::get(self::cacheKey($jobId), []);
            $participants = is_array($participants) ? $participants : [];
            $participants[] = self::participantKey($sessionId);

            Cache::put(
                self::cacheKey($jobId),
                array_values(array_unique($participants)),
                ToolResultAccess::expiration(),
            );
        });
    }

    /**
     * @return array{remaining: int, tracked: bool, wasParticipant: bool}
     */
    public static function leave(string $jobId, string $sessionId): array
    {
        return Cache::lock(self::lockKey($jobId), 5)->block(2, function () use ($jobId, $sessionId): array {
            $participants = Cache::get(self::cacheKey($jobId));

            if (! is_array($participants)) {
                return ['remaining' => 0, 'tracked' => false, 'wasParticipant' => false];
            }

            $participant = self::participantKey($sessionId);
            $wasParticipant = in_array($participant, $participants, true);
            $remainingParticipants = array_values(array_filter(
                $participants,
                fn (mixed $value): bool => is_string($value) && $value !== $participant,
            ));

            if ($remainingParticipants === []) {
                Cache::forget(self::cacheKey($jobId));
            } else {
                Cache::put(
                    self::cacheKey($jobId),
                    $remainingParticipants,
                    ToolResultAccess::expiration(),
                );
            }

            return [
                'remaining' => count($remainingParticipants),
                'tracked' => true,
                'wasParticipant' => $wasParticipant,
            ];
        });
    }

    private static function participantKey(string $sessionId): string
    {
        return hash('sha256', $sessionId);
    }

    private static function cacheKey(string $jobId): string
    {
        return "tool_job_participants_{$jobId}";
    }

    private static function lockKey(string $jobId): string
    {
        return "tool_job_participants_lock_{$jobId}";
    }
}
