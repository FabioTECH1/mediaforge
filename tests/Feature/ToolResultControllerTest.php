<?php

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('renders a refresh-safe result page for every active utility', function (string $toolId) {
    $jobId = '01KACTIVERESULTPAGE'.strtoupper(str_replace('-', '', $toolId));
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 40,
        'logs' => ['Processing files...'],
        'toolId' => $toolId,
    ], now()->addHour());

    $this->get("/tool/{$toolId}/result/{$jobId}")
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('ToolResultPage')
            ->where('toolId', $toolId)
            ->where('jobId', $jobId)
            ->where('ziggy.routes', fn ($routes): bool => array_key_exists('tools.cancel', $routes->all())));
})->with([
    'video to mp3' => 'vid-mp3',
    'image converter' => 'img-convert',
    'image compressor' => 'img-compress',
    'pdf merge and split' => 'pdf-merge',
]);

test('renders an expired result page when job data is no longer available', function () {
    $jobId = '01KMISSINGRESULTPAGE000000';

    $this->get("/tool/pdf-merge/result/{$jobId}")
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('ToolResultPage')
            ->where('toolId', 'pdf-merge')
            ->where('jobId', $jobId));
});

test('forgets expired result data before rendering the result page', function () {
    Storage::fake('local');
    $jobId = '01KEXPIREDRESULTPAGE000000';
    $filename = "expired_{$jobId}.webp";
    Storage::disk('local')->put("downloads/{$filename}", 'expired image');
    Cache::put("tool_job_{$jobId}", [
        'status' => 'completed',
        'progress' => 100,
        'logs' => ['Compression complete.'],
        'toolId' => 'img-compress',
        'filename' => $filename,
        'expiresAt' => now()->subMinute()->toISOString(),
    ], now()->addHour());

    $this->get("/tool/img-compress/result/{$jobId}")
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component('ToolResultPage'));

    expect(Cache::get("tool_job_{$jobId}"))->toBeNull();
    Storage::disk('local')->assertMissing("downloads/{$filename}");
});

test('returns 404 when a result belongs to another utility', function () {
    $jobId = '01KWRONGTOOLRESULTPAGE00000';
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 20,
        'logs' => [],
        'toolId' => 'vid-mp3',
    ], now()->addHour());

    $this->get("/tool/img-compress/result/{$jobId}")->assertNotFound();
});
