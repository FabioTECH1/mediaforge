<?php

namespace App\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

#[Signature('app:media-cleanup')]
#[Description('Cleanup media downloads based on file size and age')]
class MediaCleanup extends Command
{
    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $deletedDownloads = $this->cleanupDownloads('local') + $this->cleanupDownloads('public');
        $this->cleanupTempDirectory();

        $this->info("Deleted {$deletedDownloads} expired media files.");

        return self::SUCCESS;
    }

    private function cleanupDownloads(string $disk): int
    {
        $directory = 'downloads';
        $files = Storage::disk($disk)->files($directory);

        $count = 0;
        $now = Carbon::now();

        foreach ($files as $file) {
            $path = Storage::disk($disk)->path($file);
            $size = filesize($path);
            $lastModifiedAt = filemtime($path);

            if ($size === false || $lastModifiedAt === false) {
                continue;
            }

            $lastModified = Carbon::createFromTimestamp($lastModifiedAt);

            $shouldDelete = false;

            if ($size > 500 * 1024 * 1024) {
                if ($lastModified->diffInMinutes($now) >= 30) {
                    $shouldDelete = true;
                }
            } elseif ($size <= 100 * 1024 * 1024) {
                if ($lastModified->diffInHours($now) >= 24) {
                    $shouldDelete = true;
                }
            } else {
                if ($lastModified->diffInHours($now) >= 1) {
                    $shouldDelete = true;
                }
            }

            if ($shouldDelete) {
                Storage::disk($disk)->delete($file);
                $count++;
            }
        }

        return $count;
    }

    private function cleanupTempDirectory(): void
    {
        $tempDir = storage_path('app/temp');
        if (! file_exists($tempDir)) {
            return;
        }

        $files = scandir($tempDir);

        if ($files === false) {
            return;
        }

        $count = 0;
        $now = time();

        foreach ($files as $file) {
            if ($file === '.' || $file === '..') {
                continue;
            }

            $path = $tempDir.'/'.$file;

            if (! is_file($path)) {
                continue;
            }

            $lastModifiedAt = filemtime($path);

            if ($lastModifiedAt !== false && $now - $lastModifiedAt >= 3600) {
                unlink($path);
                $count++;
            }
        }

        $this->info("Deleted {$count} expired temporary files.");
    }
}
