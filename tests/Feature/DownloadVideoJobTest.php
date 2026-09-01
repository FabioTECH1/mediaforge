<?php

use App\Jobs\DownloadVideoJob;
use App\Utils\ToolJobCancellation;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    config(['services.yt_dlp.binary' => '/bin/true']);
});

test('download command uses argument arrays and defaults to 720p for untrusted urls', function () {
    $jobId = '01KTESTSAFEARGUMENTS00000000';
    $url = 'https://www.youtube.com/watch?v=abcdefg'.chr(36).'(id)';
    $tempPath = storage_path("app/temp/safe-output-{$jobId}.mp4");

    if (! is_dir(dirname($tempPath))) {
        mkdir(dirname($tempPath), 0755, true);
    }

    file_put_contents($tempPath, 'fake video contents');

    Process::fake([
        '*' => Process::result(output: "__MEDIAFORGE_FILE__{$tempPath}\n"),
    ]);

    (new DownloadVideoJob($url, $jobId))->handle();

    Process::assertRan(function (PendingProcess $process) use ($url): bool {
        return is_array($process->command)
            && $process->command[0] === '/bin/true'
            && in_array($url, $process->command, true)
            && in_array('--ignore-config', $process->command, true)
            && in_array('--progress-template', $process->command, true)
            && in_array('bv*[height<=720]+ba/b[height<=720]/b', $process->command, true);
    });

    expect(Cache::get("download:{$jobId}")['status'])->toBe('completed');
    Storage::disk('local')->assertExists('downloads/'.basename($tempPath));
});

test('audio downloads are explicitly transcoded to mp3', function () {
    $jobId = '01KTESTAUDIOTRANSCODE00000';
    $tempPath = storage_path("app/temp/audio-output-{$jobId}.mp3");

    if (! is_dir(dirname($tempPath))) {
        mkdir(dirname($tempPath), 0755, true);
    }

    file_put_contents($tempPath, 'fake audio contents');

    Process::fake([
        '*' => Process::result(output: "__MEDIAFORGE_FILE__{$tempPath}\n"),
    ]);

    (new DownloadVideoJob('https://youtu.be/abcdefg', $jobId, 'audio'))->handle();

    Process::assertRan(function (PendingProcess $process): bool {
        if (! is_array($process->command)) {
            return false;
        }

        return in_array('--extract-audio', $process->command, true)
            && in_array('--audio-format', $process->command, true)
            && in_array('mp3', $process->command, true)
            && in_array('--audio-quality', $process->command, true)
            && in_array('320K', $process->command, true);
    });

    expect(Cache::get("download:{$jobId}"))
        ->status->toBe('completed')
        ->filename->toEndWith('.mp3')
        ->expiresAt->toBeString();
});

test('completed downloads expose a readable name while retaining the unique storage filename', function () {
    $jobId = '01KTESTFRIENDLYNAME000000';
    $storageFilename = substr($jobId, 0, 26).'_Flower_Pads_Official_Lyric_Video__MEDIAFORGE_ID__OlgAZ6LS-30.webm';
    $tempPath = storage_path("app/temp/{$storageFilename}");

    if (! is_dir(dirname($tempPath))) {
        mkdir(dirname($tempPath), 0755, true);
    }

    file_put_contents($tempPath, 'fake video contents');

    Process::fake([
        '*' => Process::result(output: "__MEDIAFORGE_FILE__{$tempPath}\n"),
    ]);

    (new DownloadVideoJob('https://youtu.be/OlgAZ6LS-30', $jobId, '720p'))->handle();

    expect(Cache::get("download:{$jobId}"))
        ->status->toBe('completed')
        ->filename->toBe($storageFilename)
        ->downloadName->toBe('Flower Pads Official Lyric Video.webm');

    Storage::disk('local')->assertExists("downloads/{$storageFilename}");

    Process::assertRan(function (PendingProcess $process): bool {
        return is_array($process->command)
            && collect($process->command)->contains(
                fn (string $argument): bool => str_contains($argument, '__MEDIAFORGE_ID__'),
            );
    });
});

test('unavailable media fails immediately with an accurate message', function () {
    $jobId = '01KTESTMEDIAUNAVAILABLE000';

    Process::fake([
        '*' => Process::result(
            errorOutput: 'ERROR: [youtube] example: This video is unavailable',
            exitCode: 1,
        ),
    ]);

    (new DownloadVideoJob('https://www.youtube.com/watch?v=example', $jobId, '720p'))->handle();

    expect(Cache::get("download:{$jobId}"))
        ->status->toBe('failed')
        ->error->toBe('media_unavailable')
        ->message->toBe('This video is unavailable, private, deleted, or restricted. Please try another public link.');

    Process::assertRanTimes(function (PendingProcess $process): bool {
        return is_array($process->command) && $process->command[0] === '/bin/true';
    }, times: 1);
});

test('download jobs are unique by request fingerprint', function () {
    $job = new DownloadVideoJob(
        'https://www.youtube.com/watch?v=abcdefg',
        '01KTESTUNIQUEJOB00000000000',
        '1080p',
        'fingerprint-value',
    );

    expect($job)
        ->toBeInstanceOf(ShouldBeUnique::class)
        ->and($job->uniqueId())->toBe('media-download:fingerprint-value');
});

test('a cancelled download job exits without running or overwriting its status', function () {
    $jobId = '01KDOWNLOADJOBCANCELLED000';
    $fingerprint = 'cancelled-job-fingerprint';
    Cache::put("download:{$jobId}", [
        'status' => 'cancelled',
        'progress' => 0,
        'message' => 'Download cancelled.',
        'error' => 'cancelled',
    ], now()->addHour());
    Cache::put("download:fingerprint:{$fingerprint}", $jobId, now()->addHour());
    ToolJobCancellation::request($jobId);
    Process::fake();

    (new DownloadVideoJob(
        'https://www.youtube.com/watch?v=abcdefg',
        $jobId,
        '720p',
        $fingerprint,
    ))->handle();

    Process::assertNothingRan();
    expect(Cache::get("download:{$jobId}"))
        ->status->toBe('cancelled')
        ->progress->toBe(0)
        ->message->toBe('Download cancelled.')
        ->error->toBe('cancelled');
    expect(Cache::has("download:fingerprint:{$fingerprint}"))->toBeFalse();
});

test('a running media process is stopped when cancellation is requested', function () {
    $jobId = '01KDOWNLOADRUNNINGCANCEL00';
    $fingerprint = 'running-cancellation-fingerprint';
    Cache::put("download:{$jobId}", [
        'status' => 'processing',
        'progress' => 10,
        'message' => 'Preparing your download.',
    ], now()->addHour());
    Cache::put("download:fingerprint:{$fingerprint}", $jobId, now()->addHour());
    Process::fake(function () use ($jobId) {
        Cache::put("download:{$jobId}", [
            'status' => 'cancelled',
            'progress' => 0,
            'message' => 'Download cancelled.',
            'error' => 'cancelled',
        ], now()->addHour());
        ToolJobCancellation::request($jobId);

        return Process::describe()->iterations(3);
    });

    (new DownloadVideoJob(
        'https://www.youtube.com/watch?v=abcdefg',
        $jobId,
        '720p',
        $fingerprint,
    ))->handle();

    Process::assertRanTimes(fn (PendingProcess $process): bool => is_array($process->command), times: 1);
    expect(Cache::get("download:{$jobId}"))
        ->status->toBe('cancelled')
        ->progress->toBe(0)
        ->message->toBe('Download cancelled.')
        ->error->toBe('cancelled');
    expect(Cache::has("download:fingerprint:{$fingerprint}"))->toBeFalse();
});
