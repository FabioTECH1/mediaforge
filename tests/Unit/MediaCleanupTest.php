<?php

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    Storage::fake('local');
    Storage::fake('public');
    Carbon::setTestNow('2026-08-30 12:00:00');
});

afterEach(function () {
    Carbon::setTestNow();
});

test('removes expired downloads while preserving recent downloads', function () {
    Storage::disk('local')->put('downloads/expired.mp4', 'expired');
    Storage::disk('local')->put('downloads/recent.mp4', 'recent');
    touch(Storage::disk('local')->path('downloads/expired.mp4'), now()->subHours(25)->timestamp);
    touch(Storage::disk('local')->path('downloads/recent.mp4'), now()->subHours(23)->timestamp);

    $this->artisan('app:media-cleanup')->assertSuccessful();

    Storage::disk('local')->assertMissing('downloads/expired.mp4');
    Storage::disk('local')->assertExists('downloads/recent.mp4');
});

test('keeps a 100 MB download for the full 24 hour retention period', function () {
    $path = Storage::disk('local')->path('downloads/boundary.mp4');
    Storage::disk('local')->makeDirectory('downloads');
    $stream = fopen($path, 'wb');

    expect($stream)->not->toBeFalse();
    ftruncate($stream, 100 * 1024 * 1024);
    fclose($stream);
    touch($path, now()->subHours(2)->timestamp);

    $this->artisan('app:media-cleanup')->assertSuccessful();

    Storage::disk('local')->assertExists('downloads/boundary.mp4');
});

test('schedules one media cleanup task every ten minutes without overlaps', function () {
    $exitCode = Artisan::call('schedule:list');
    $output = Artisan::output();
    $cleanupEvent = collect(app(Schedule::class)->events())->first(
        fn ($event): bool => str_contains($event->command ?? '', 'app:media-cleanup'),
    );

    expect($exitCode)
        ->toBe(0)
        ->and(substr_count($output, 'app:media-cleanup'))->toBe(1)
        ->and($output)->toContain('*/10 * * * *')
        ->and($cleanupEvent)->not->toBeNull()
        ->withoutOverlapping->toBeTrue();
});
