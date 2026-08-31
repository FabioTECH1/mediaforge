<?php

use App\Jobs\VideoToMp3Job;
use App\Utils\ToolJobCancellation;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

test('does not extract audio after cancellation is requested', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEOCANCELLED000000000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    $fingerprint = 'cancelled-video-fingerprint';
    Storage::disk('local')->put($inputPath, 'video contents');
    Cache::put("tool_vid_mp3:fingerprint:{$fingerprint}:320k", $jobId, now()->addHour());
    ToolJobCancellation::request($jobId);

    (new VideoToMp3Job($jobId, $inputPath, 'sample.mp4', $fingerprint))->handle();

    Storage::disk('local')->assertMissing($inputPath);
    expect(Cache::get("tool_vid_mp3:fingerprint:{$fingerprint}:320k"))->toBeNull();
});

test('stops a running FFmpeg process when cancellation is requested', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEORUNNINGCANCEL00000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    $fingerprint = 'running-video-cancellation-fingerprint';
    Storage::disk('local')->put($inputPath, 'video contents');
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 15,
        'message' => 'Extracting audio.',
    ], now()->addHour());
    Cache::put("tool_vid_mp3:fingerprint:{$fingerprint}:320k", $jobId, now()->addHour());
    $processNumber = 0;
    Process::fake(function () use (&$processNumber, $jobId) {
        $processNumber++;

        if ($processNumber === 1) {
            return Process::result(output: json_encode([
                'streams' => [['codec_type' => 'audio']],
                'format' => ['duration' => '20.000000'],
            ]));
        }

        Cache::put("tool_job_{$jobId}", [
            'status' => 'cancelled',
            'progress' => 0,
            'message' => 'Processing was cancelled.',
        ], now()->addHour());
        ToolJobCancellation::request($jobId);

        return Process::describe()->iterations(3);
    });

    (new VideoToMp3Job($jobId, $inputPath, 'sample.mp4', $fingerprint))->handle();

    Process::assertRanTimes(fn (PendingProcess $process): bool => is_array($process->command), times: 2);
    Storage::disk('local')->assertMissing($inputPath);
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('cancelled')
        ->progress->toBe(0);
    expect(Cache::get("tool_vid_mp3:fingerprint:{$fingerprint}:320k"))->toBeNull();
});

test('converts a private video with safe FFmpeg arguments and cleans the source', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEOTOMP3SUCCESS000000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    $filename = 'sample_video_'.$jobId.'.mp3';
    Storage::disk('local')->put($inputPath, 'video contents');
    Storage::disk('local')->put('downloads/'.$filename, 'converted mp3 contents');
    Process::fake([
        '*' => Process::sequence()
            ->push(Process::result(output: json_encode([
                'streams' => [['codec_type' => 'audio']],
                'format' => ['duration' => '2.000000'],
            ])))
            ->push(Process::result(output: "out_time_ms=1000000\nprogress=end\n")),
    ]);

    (new VideoToMp3Job($jobId, $inputPath, 'sample video.mp4'))->handle();

    Process::assertRanTimes(function (PendingProcess $process): bool {
        return is_array($process->command);
    }, times: 2);
    Process::assertRan(function (PendingProcess $process): bool {
        return is_array($process->command)
            && in_array('ffmpeg', $process->command, true)
            && in_array('-nostdin', $process->command, true)
            && in_array('-progress', $process->command, true)
            && in_array('pipe:1', $process->command, true)
            && in_array('libmp3lame', $process->command, true)
            && in_array('320k', $process->command, true);
    });
    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertExists('downloads/'.$filename);
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->progress->toBe(100)
        ->filename->toBe($filename)
        ->displayFilename->toBe('sample_video.mp3')
        ->expiresAt->toBeString();
});

test('returns a stable error and removes private files after permanent conversion failure', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEOTOMP3FAILURE000000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    $filename = 'sample_'.$jobId.'.mp3';
    $fingerprint = 'video-fingerprint';
    Storage::disk('local')->put($inputPath, 'invalid video contents');
    Storage::disk('local')->put('downloads/'.$filename, 'partial output');
    Cache::put("tool_vid_mp3:fingerprint:{$fingerprint}:320k", $jobId, now()->addHour());
    Process::fake([
        '*' => Process::sequence()
            ->push(Process::result(output: json_encode([
                'streams' => [['codec_type' => 'audio']],
                'format' => ['duration' => '2.000000'],
            ])))
            ->push(Process::result(
                errorOutput: '/private/path sensitive decoder details',
                exitCode: 1,
            )),
    ]);

    (new VideoToMp3Job($jobId, $inputPath, 'sample.mp4', $fingerprint))->handle();

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertMissing('downloads/'.$filename);
    $status = Cache::get("tool_job_{$jobId}");
    expect($status)
        ->status->toBe('failed')
        ->error->toBe('conversion_failed')
        ->and(json_encode($status))->not->toContain('sensitive decoder details')
        ->not->toContain('/private/path');
    expect(Cache::get("tool_vid_mp3:fingerprint:{$fingerprint}:320k"))->toBeNull();
});

test('returns a specific error without running FFmpeg when the video has no audio stream', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEOTOMP3NOAUDIO00000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    Storage::disk('local')->put($inputPath, 'silent video contents');
    Process::fake([
        '*' => Process::result(output: json_encode([
            'streams' => [],
            'format' => ['duration' => '2.000000'],
        ])),
    ]);

    (new VideoToMp3Job($jobId, $inputPath, 'silent.mp4'))->handle();

    Process::assertRanTimes(function (PendingProcess $process): bool {
        return is_array($process->command);
    }, times: 1);
    Process::assertRan(function (PendingProcess $process): bool {
        return is_array($process->command) && in_array('ffprobe', $process->command, true);
    });
    Storage::disk('local')->assertMissing($inputPath);
    $status = Cache::get("tool_job_{$jobId}");
    expect($status)
        ->status->toBe('failed')
        ->error->toBe('no_audio_stream')
        ->message->toBe('This video does not contain an audio track. Choose a video recorded or downloaded with audio.');
});

test('retains the source video when a transient process exception will be retried', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEOTOMP3RETRY00000000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    Storage::disk('local')->put($inputPath, 'video contents');
    Process::fake(fn () => throw new RuntimeException('processor temporarily unavailable'));

    expect(fn () => (new VideoToMp3Job($jobId, $inputPath, 'sample.mp4'))->handle())
        ->toThrow(RuntimeException::class, 'processor temporarily unavailable');

    Storage::disk('local')->assertExists($inputPath);
});

test('cleans private files and records failure after all retries are exhausted', function () {
    Storage::fake('local');
    $jobId = '01KVIDEOTOMP3EXHAUSTED0000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    $filename = 'sample_'.$jobId.'.mp3';
    Storage::disk('local')->put($inputPath, 'video contents');
    Storage::disk('local')->put('downloads/'.$filename, 'partial output');
    $job = new VideoToMp3Job($jobId, $inputPath, 'sample.mp4');

    $job->failed(new RuntimeException('processor unavailable'));

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertMissing('downloads/'.$filename);
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('failed')
        ->error->toBe('processor_unavailable');
});
