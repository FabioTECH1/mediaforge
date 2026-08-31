<?php

use App\Utils\ToolJobCancellation;
use App\Utils\ToolJobParticipation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

test('cancels an active link download and removes its generated file', function () {
    Storage::fake('local');
    $jobId = '01KDOWNLOADCANCELACTIVE000';
    $fingerprint = 'download-cancellation-fingerprint';
    $cancelToken = 'active-download-cancel-token';
    $filename = substr($jobId, 0, 26).'_video.webm';
    Storage::disk('local')->put("downloads/{$filename}", 'partial download');
    Cache::put("download:fingerprint:{$fingerprint}", $jobId, now()->addHour());
    Cache::put("download:{$jobId}", [
        'status' => 'downloading',
        'progress' => 42,
        'message' => 'Downloading your media…',
        'logs' => [],
        'fingerprint' => $fingerprint,
        'filename' => $filename,
    ], now()->addHour());
    ToolJobParticipation::join($jobId, $cancelToken);

    $this->post("/api/download/{$jobId}/cancel", ['cancelToken' => $cancelToken])
        ->assertRedirect('/')
        ->assertSessionHas('status', 'Download cancelled.');

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeTrue();
    expect(Cache::get("download:{$jobId}"))
        ->status->toBe('cancelled')
        ->progress->toBe(0)
        ->message->toBe('Download cancelled.')
        ->error->toBe('cancelled')
        ->not->toHaveKey('filename');
    expect(Cache::has("download:fingerprint:{$fingerprint}"))->toBeFalse();
    Storage::disk('local')->assertMissing("downloads/{$filename}");
});

test('keeps a shared link download running until its last participant cancels', function () {
    $jobId = '01KDOWNLOADCANCELSHARED000';
    $firstToken = 'first-download-participant';
    $lastToken = 'last-download-participant';
    Cache::put("download:{$jobId}", [
        'status' => 'downloading',
        'progress' => 35,
        'message' => 'Downloading your media…',
        'logs' => [],
    ], now()->addHour());
    ToolJobParticipation::join($jobId, $firstToken);
    ToolJobParticipation::join($jobId, $lastToken);

    $this->post("/api/download/{$jobId}/cancel", ['cancelToken' => $firstToken])
        ->assertRedirect('/')
        ->assertSessionHas('status', 'You stopped waiting. Shared downloading will continue.');

    expect(Cache::get("download:{$jobId}"))->status->toBe('downloading');
    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();

    $this->post("/api/download/{$jobId}/cancel", ['cancelToken' => $lastToken])
        ->assertRedirect('/');

    expect(Cache::get("download:{$jobId}"))->status->toBe('cancelled');
    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeTrue();
});

test('does not let an unrecognized participant cancel a link download', function () {
    $jobId = '01KDOWNLOADCANCELUNAUTH000';
    Cache::put("download:{$jobId}", [
        'status' => 'downloading',
        'progress' => 35,
        'message' => 'Downloading your media…',
        'logs' => [],
    ], now()->addHour());
    ToolJobParticipation::join($jobId, 'valid-participant-token');

    $this->post("/api/download/{$jobId}/cancel", ['cancelToken' => 'invalid-participant-token'])
        ->assertNotFound();

    expect(Cache::get("download:{$jobId}"))->status->toBe('downloading');
    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();
});

test('does not create cancellation state for an unknown link download', function () {
    $jobId = '01KDOWNLOADCANCELMISSING000';

    $this->post("/api/download/{$jobId}/cancel")->assertNotFound();

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();
});

test('leaves a completed link download available', function () {
    Storage::fake('local');
    $jobId = '01KDOWNLOADCANCELCOMPLETE00';
    $filename = substr($jobId, 0, 26).'_video.webm';
    Storage::disk('local')->put("downloads/{$filename}", 'completed download');
    Cache::put("download:{$jobId}", [
        'status' => 'completed',
        'progress' => 100,
        'message' => 'Your download is ready.',
        'logs' => [],
        'filename' => $filename,
    ], now()->addHour());

    $this->post("/api/download/{$jobId}/cancel")->assertRedirect('/');

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();
    expect(Cache::get("download:{$jobId}"))->status->toBe('completed');
    Storage::disk('local')->assertExists("downloads/{$filename}");
});
