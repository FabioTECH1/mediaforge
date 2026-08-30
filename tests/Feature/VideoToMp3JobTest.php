<?php

use App\Jobs\VideoToMp3Job;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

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
            ->push(Process::result(output: "2.000000\n"))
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
        ->filename->toBe($filename);
});

test('returns a stable error and removes private files after permanent conversion failure', function () {
    Storage::fake('local');
    Process::preventStrayProcesses();
    $jobId = '01KVIDEOTOMP3FAILURE000000';
    $inputPath = "tool-uploads/{$jobId}.mp4";
    $filename = 'sample_'.$jobId.'.mp3';
    Storage::disk('local')->put($inputPath, 'invalid video contents');
    Storage::disk('local')->put('downloads/'.$filename, 'partial output');
    Process::fake([
        '*' => Process::sequence()
            ->push(Process::result(output: "2.000000\n"))
            ->push(Process::result(
                errorOutput: '/private/path sensitive decoder details',
                exitCode: 1,
            )),
    ]);

    (new VideoToMp3Job($jobId, $inputPath, 'sample.mp4'))->handle();

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertMissing('downloads/'.$filename);
    $status = Cache::get("tool_job_{$jobId}");
    expect($status)
        ->status->toBe('failed')
        ->error->toBe('conversion_failed')
        ->and(json_encode($status))->not->toContain('sensitive decoder details')
        ->not->toContain('/private/path');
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
