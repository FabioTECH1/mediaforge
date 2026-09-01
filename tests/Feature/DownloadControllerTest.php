<?php

use App\Jobs\DownloadVideoJob;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

test('store method validates url and returns job id', function () {
    Bus::fake();

    $response = $this->postJson('/api/download', [
        'url' => 'https://www.youtube.com/watch?v=abcdefg',
    ]);

    $response->assertSuccessful();
    $response->assertJsonStructure([
        'jobId',
        'cancelToken',
        'status',
        'message',
        'platform',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('queued');
    expect($data['platform'])->toBe('YouTube');
    expect($data['jobId'])->toBeString();
    expect($data['cancelToken'])->toBeString()->toHaveLength(64);

    Bus::assertDispatched(
        DownloadVideoJob::class,
        fn (DownloadVideoJob $job): bool => $job->quality === '720p',
    );
});

test('returns a structured error when downloads are rate limited', function () {
    Bus::fake();

    foreach (range(1, 5) as $attempt) {
        $this->postJson('/api/download', [
            'url' => "https://www.youtube.com/watch?v=example{$attempt}",
        ])->assertSuccessful();
    }

    $this->postJson('/api/download', [
        'url' => 'https://www.youtube.com/watch?v=limited',
    ])->assertTooManyRequests()->assertExactJson([
        'status' => 'failed',
        'message' => 'Too many download requests. Please wait a minute and try again.',
        'error' => 'too_many_requests',
    ]);
});

test('store method rejects invalid urls', function (string $url, string $expectedError) {
    $response = $this->postJson('/api/download', [
        'url' => $url,
    ]);

    $response->assertStatus(422);
    $response->assertJsonStructure([
        'status',
        'message',
        'error',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('failed');
    expect($data['error'])->toBe('invalid_url');
    expect($data['message'])->toContain($expectedError);
})->with([
    'generic url' => ['https://example.com/video.mp4', 'valid URL from TikTok'],
    'empty url' => ['', 'valid URL'],
    'invalid format' => ['not-a-url', 'valid URL'],
    'allowlist bypass' => ['https://example.com/?next=https://youtube.com/watch?v=abcdefg', 'valid URL'],
    'shell substitution' => ['https://youtube.com/watch?v=abcdefg'.chr(36).'(id)', 'valid URL'],
]);

test('store method rejects unsupported quality values', function () {
    Bus::fake();

    $this->postJson('/api/download', [
        'url' => 'https://www.youtube.com/watch?v=abcdefg',
        'quality' => 'unlimited',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors('quality');

    Bus::assertNotDispatched(DownloadVideoJob::class);
});

test('duplicate active requests reuse one job', function () {
    Bus::fake();

    $payload = [
        'url' => 'https://www.youtube.com/watch?v=abcdefg',
        'quality' => '720p',
    ];

    $firstResponse = $this->postJson('/api/download', $payload)->assertSuccessful();
    $secondResponse = $this->postJson('/api/download', $payload)->assertSuccessful();

    expect($secondResponse->json('jobId'))->toBe($firstResponse->json('jobId'));
    expect($secondResponse->json('cancelToken'))->not->toBe($firstResponse->json('cancelToken'));
    Bus::assertDispatchedTimes(DownloadVideoJob::class, 1);
});

test('status method returns job information', function () {
    $jobId = Str::uuid()->toString();

    $jobData = [
        'status' => 'processing',
        'progress' => 30,
        'message' => 'Downloading video from YouTube...',
        'platform' => 'YouTube',
        'timestamp' => now()->toISOString(),
    ];

    Cache::put('download:'.$jobId, $jobData, now()->addHours(24));

    $response = $this->getJson("/api/download/{$jobId}/status");

    $response->assertSuccessful();
    $response->assertJsonStructure([
        'status',
        'message',
        'platform',
        'timestamp',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('processing');
    expect($data['platform'])->toBe('YouTube');
    expect($data['message'])->toBe('Downloading video from YouTube...');
});

test('status method returns 404 for non-existent job', function () {
    $jobId = Str::uuid()->toString();

    $response = $this->getJson("/api/download/{$jobId}/status");

    $response->assertStatus(404);
    $response->assertJsonStructure([
        'status',
        'message',
        'error',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('failed');
    expect($data['error'])->toBe('not_found');
});

test('progress method returns job progress with logs', function () {
    $jobId = Str::uuid()->toString();

    $jobData = [
        'status' => 'downloading',
        'progress' => 45,
        'message' => 'Downloading video (45%)...',
        'logs' => [
            ['message' => 'Job queued for processing', 'timestamp' => now()->toISOString(), 'level' => 'info'],
            ['message' => 'Starting download from YouTube', 'timestamp' => now()->toISOString(), 'level' => 'info'],
        ],
        'timestamp' => now()->toISOString(),
    ];

    Cache::put('download:'.$jobId, $jobData, now()->addHours(24));

    $response = $this->getJson("/api/download/{$jobId}/progress");

    $response->assertSuccessful();
    $response->assertJsonStructure([
        'status',
        'progress',
        'message',
        'logs',
        'timestamp',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('downloading');
    expect($data['progress'])->toBe(45);
    expect($data['logs'])->toBeArray();
    expect($data['logs'])->toHaveCount(2);
});

test('progress method returns 404 for non-existent job progress', function () {
    $jobId = Str::uuid()->toString();

    $response = $this->getJson("/api/download/{$jobId}/progress");

    $response->assertStatus(404);
    $response->assertJsonStructure([
        'status',
        'progress',
        'message',
        'logs',
        'error',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('failed');
    expect($data['progress'])->toBe(0);
    expect($data['logs'])->toBeArray();
    expect($data['logs'])->toBeEmpty();
});

test('completed job status includes download url', function () {
    Storage::fake('local');
    $jobId = Str::uuid()->toString();
    $filename = $jobId.'.mp4';
    $downloadName = 'Flower Pads Official Lyric Video.mp4';
    Storage::disk('local')->put('downloads/'.$filename, 'video contents');

    $jobData = [
        'status' => 'completed',
        'progress' => 100,
        'message' => 'Download completed successfully!',
        'platform' => 'YouTube',
        'filename' => $filename,
        'downloadName' => $downloadName,
        'fileSize' => '15.2 MB',
        'timestamp' => now()->toISOString(),
    ];

    Cache::put('download:'.$jobId, $jobData, now()->addHours(24));

    $response = $this->getJson("/api/download/{$jobId}/status");

    $response->assertSuccessful();
    $response->assertJsonStructure([
        'status',
        'message',
        'platform',
        'downloadUrl',
        'filename',
        'downloadName',
        'fileSize',
        'timestamp',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('completed');
    expect($data['downloadUrl'])->toStartWith('/api/download/'.$jobId.'/file?');
    expect($data['filename'])->toBe($filename);
    expect($data['downloadName'])->toBe($downloadName);
    expect($data['fileSize'])->toBe('15.2 MB');

    $this->get($data['downloadUrl'])->assertSuccessful();
});

test('completed legacy jobs expose a readable download name', function () {
    Storage::fake('local');
    $jobId = '01M19M17N2FMNDQO1MACNV5G9D';
    $filename = substr($jobId, 0, 26).'_Flower_Pads_Official_Lyric_Video_OlgAZ6LS-30.webm';
    Storage::disk('local')->put('downloads/'.$filename, 'video contents');

    Cache::put("download:{$jobId}", [
        'status' => 'completed',
        'progress' => 100,
        'message' => 'Download completed successfully!',
        'platform' => 'YouTube',
        'filename' => $filename,
        'fileSize' => '16.56 MB',
        'timestamp' => now()->toISOString(),
    ], now()->addHours(24));

    $this->getJson("/api/download/{$jobId}/status")
        ->assertSuccessful()
        ->assertJsonPath('filename', $filename)
        ->assertJsonPath('downloadName', 'Flower Pads Official Lyric Video.webm');
});

test('expired downloads return gone and remove their stored file', function () {
    Storage::fake('local');
    $jobId = '01KEXPIREDDOWNLOAD0000000';
    $filename = $jobId.'.mp4';
    $fingerprint = 'expired-download-fingerprint';
    Storage::disk('local')->put("downloads/{$filename}", 'video contents');

    Cache::put("download:{$jobId}", [
        'status' => 'completed',
        'progress' => 100,
        'message' => 'Download completed successfully!',
        'platform' => 'YouTube',
        'filename' => $filename,
        'fingerprint' => $fingerprint,
        'expiresAt' => now()->subMinute()->toISOString(),
        'timestamp' => now()->subHour()->toISOString(),
    ], now()->addHour());
    Cache::put("download:fingerprint:{$fingerprint}", $jobId, now()->addHour());

    $this->getJson("/api/download/{$jobId}/status")
        ->assertGone()
        ->assertJsonPath('error', 'expired');

    Storage::disk('local')->assertMissing("downloads/{$filename}");
    expect(Cache::get("download:{$jobId}"))->toBeNull();
    expect(Cache::get("download:fingerprint:{$fingerprint}"))->toBeNull();
});

test('failed job status includes error information', function () {
    $jobId = Str::uuid()->toString();

    $jobData = [
        'status' => 'failed',
        'progress' => 0,
        'message' => 'The video exceeds the 100MB size limit. Please try a shorter video.',
        'platform' => 'YouTube',
        'error' => 'file_too_large',
        'timestamp' => now()->toISOString(),
    ];

    Cache::put('download:'.$jobId, $jobData, now()->addHours(24));

    $response = $this->getJson("/api/download/{$jobId}/status");

    $response->assertSuccessful();
    $response->assertJsonStructure([
        'status',
        'message',
        'platform',
        'error',
        'timestamp',
    ]);

    $data = $response->json();
    expect($data['status'])->toBe('failed');
    expect($data['error'])->toBe('file_too_large');
    expect($data['message'])->toContain('100MB size limit');
});
