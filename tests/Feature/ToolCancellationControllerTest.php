<?php

use App\Http\Controllers\ToolCancellationController;
use App\Utils\ToolJobCancellation;
use App\Utils\ToolJobParticipation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

test('cancels a utility job and removes its private files', function () {
    Storage::fake('local');
    $jobId = '01KTOOLCANCELLATION00000000';
    $inputPath = "tool-uploads/{$jobId}/0.png";
    $workPath = "tool-work/{$jobId}/preview.webp";
    $outputPath = "downloads/image_{$jobId}.webp";
    Storage::disk('local')->put($inputPath, 'input');
    Storage::disk('local')->put($workPath, 'work');
    Storage::disk('local')->put($outputPath, 'output');
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 45,
        'logs' => ['Processing image...'],
        'toolId' => 'img-convert',
        'filename' => basename($outputPath),
    ], now()->addHour());
    $sessionId = str_repeat('c', 40);
    ToolJobParticipation::join($jobId, $sessionId);
    $request = Request::create("/api/tools/img-convert/jobs/{$jobId}/cancel", 'POST');
    $session = app('session')->driver();
    $session->setId($sessionId);
    $request->setLaravelSession($session);

    $response = app(ToolCancellationController::class)($request, 'img-convert', $jobId);

    expect($response->getTargetUrl())->toBe(route('tool.show', ['toolId' => 'img-convert']));
    expect($session->get('status'))->toBe('Processing cancelled.');

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeTrue();
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('cancelled')
        ->progress->toBe(0)
        ->message->toBe('Processing was cancelled.')
        ->not->toHaveKey('filename');
    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertMissing($workPath);
    Storage::disk('local')->assertMissing($outputPath);
});

test('does not cancel a utility job when participant tracking is missing', function () {
    Storage::fake('local');
    $jobId = '01KTOOLCANCELUNTRACKED000000';
    $outputPath = "downloads/image_{$jobId}.webp";
    Storage::disk('local')->put($outputPath, 'output');
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 45,
        'logs' => [],
        'toolId' => 'img-convert',
        'filename' => basename($outputPath),
    ], now()->addHour());

    $this->post("/api/tools/img-convert/jobs/{$jobId}/cancel")->assertNotFound();

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();
    expect(Cache::get("tool_job_{$jobId}"))->status->toBe('processing');
    Storage::disk('local')->assertExists($outputPath);
});

test('does not let an unrecognized session cancel a utility job', function () {
    $jobId = '01KTOOLCANCELUNRECOGNIZED00';
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 45,
        'logs' => [],
        'toolId' => 'img-convert',
    ], now()->addHour());
    ToolJobParticipation::join($jobId, 'different-session-id');

    $this->post("/api/tools/img-convert/jobs/{$jobId}/cancel")->assertNotFound();

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();
    expect(Cache::get("tool_job_{$jobId}"))->status->toBe('processing');
});

test('does not cancel a result belonging to another utility', function () {
    $jobId = '01KWRONGCANCELLATION0000000';
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 20,
        'logs' => [],
        'toolId' => 'vid-mp3',
    ], now()->addHour());

    $this->post("/api/tools/img-convert/jobs/{$jobId}/cancel")->assertNotFound();

    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();
    expect(Cache::get("tool_job_{$jobId}"))->status->toBe('processing');
});

test('keeps a shared job running until its last participant cancels', function () {
    Storage::fake('local');
    $jobId = '01KSHAREDCANCELLATION000000';
    Cache::put("tool_job_{$jobId}", [
        'status' => 'processing',
        'progress' => 40,
        'logs' => [],
        'toolId' => 'vid-mp3',
    ], now()->addHour());
    $firstSessionId = str_repeat('a', 40);
    $lastSessionId = str_repeat('b', 40);
    ToolJobParticipation::join($jobId, $firstSessionId);
    ToolJobParticipation::join($jobId, $lastSessionId);
    $controller = app(ToolCancellationController::class);

    $firstRequest = Request::create("/api/tools/vid-mp3/jobs/{$jobId}/cancel", 'POST');
    $firstSession = app('session')->driver();
    $firstSession->setId($firstSessionId);
    $firstRequest->setLaravelSession($firstSession);
    $controller($firstRequest, 'vid-mp3', $jobId);

    expect(Cache::get("tool_job_{$jobId}"))->status->toBe('processing');
    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeFalse();

    $lastRequest = Request::create("/api/tools/vid-mp3/jobs/{$jobId}/cancel", 'POST');
    $lastSession = app('session')->driver();
    $lastSession->setId($lastSessionId);
    $lastRequest->setLaravelSession($lastSession);
    $controller($lastRequest, 'vid-mp3', $jobId);

    expect(Cache::get("tool_job_{$jobId}"))->status->toBe('cancelled');
    expect(ToolJobCancellation::hasBeenRequested($jobId))->toBeTrue();
});
