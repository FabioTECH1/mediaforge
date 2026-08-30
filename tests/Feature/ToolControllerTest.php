<?php

use App\Jobs\ProcessImagesJob;
use App\Jobs\VideoToMp3Job;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

test('queues one validated video for MP3 extraction', function () {
    Storage::fake('local');
    Bus::fake([VideoToMp3Job::class]);
    $video = UploadedFile::fake()->create('sample.mp4', 512, 'video/mp4');

    $response = $this->from('/tool/vid-mp3')->post('/api/tools/vid-mp3/process', [
        'files' => [$video],
        'options' => '{}',
    ]);

    $response->assertRedirect('/tool/vid-mp3')->assertSessionHas('jobId');
    $jobId = session('jobId');
    expect($jobId)->toBeString();
    Storage::disk('local')->assertExists("tool-uploads/{$jobId}.mp4");
    Bus::assertDispatched(VideoToMp3Job::class, function (VideoToMp3Job $job) use ($jobId): bool {
        return $job->jobId === $jobId
            && $job->inputPath === "tool-uploads/{$jobId}.mp4"
            && $job->originalName === 'sample.mp4';
    });
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('queued')
        ->progress->toBe(0);
});

test('returns validation errors when no video is uploaded', function () {
    Bus::fake([VideoToMp3Job::class]);

    $response = $this->from('/tool/vid-mp3')->post('/api/tools/vid-mp3/process', []);

    $response->assertRedirect('/tool/vid-mp3')
        ->assertSessionHasErrors(['files' => 'Please upload one video file.']);
    Bus::assertNotDispatched(VideoToMp3Job::class);
});

test('rejects more than one video', function () {
    Bus::fake([VideoToMp3Job::class]);

    $response = $this->from('/tool/vid-mp3')->post('/api/tools/vid-mp3/process', [
        'files' => [
            UploadedFile::fake()->create('first.mp4', 100, 'video/mp4'),
            UploadedFile::fake()->create('second.mp4', 100, 'video/mp4'),
        ],
    ]);

    $response->assertRedirect('/tool/vid-mp3')
        ->assertSessionHasErrors(['files' => 'Please upload only one video at a time.']);
    Bus::assertNotDispatched(VideoToMp3Job::class);
});

test('rejects files whose content is not a supported video', function () {
    Bus::fake([VideoToMp3Job::class]);
    $fakeVideo = UploadedFile::fake()->create('renamed.mp4', 100, 'application/x-php');

    $response = $this->from('/tool/vid-mp3')->post('/api/tools/vid-mp3/process', [
        'files' => [$fakeVideo],
    ]);

    $response->assertRedirect('/tool/vid-mp3')
        ->assertSessionHasErrors(['files.0' => 'Upload a supported MP4, MOV, AVI, MKV, WebM, MPEG, or MPG video.']);
    Bus::assertNotDispatched(VideoToMp3Job::class);
});

test('rejects videos larger than 100 MB', function () {
    Bus::fake([VideoToMp3Job::class]);
    $video = UploadedFile::fake()->create('large.mp4', 102_401, 'video/mp4');

    $response = $this->from('/tool/vid-mp3')->post('/api/tools/vid-mp3/process', [
        'files' => [$video],
    ]);

    $response->assertRedirect('/tool/vid-mp3')
        ->assertSessionHasErrors(['files.0' => 'The video must not exceed 100 MB.']);
    Bus::assertNotDispatched(VideoToMp3Job::class);
});

test('returns 404 before storing files for unsupported tools', function () {
    Storage::fake('local');
    Bus::fake([VideoToMp3Job::class]);

    $response = $this->post('/api/tools/not-a-tool/process', [
        'files' => [UploadedFile::fake()->create('sample.mp4', 100, 'video/mp4')],
    ]);

    $response->assertNotFound();
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
    Bus::assertNotDispatched(VideoToMp3Job::class);
});

test('returns a signed private download URL for completed jobs', function () {
    Storage::fake('local');
    Storage::fake('public');
    $jobId = '01KVIDEOTOMP3SIGNED0000000';
    $filename = 'sample_'.$jobId.'.mp3';
    Storage::disk('local')->put('downloads/'.$filename, 'private mp3 contents');
    Cache::put("tool_job_{$jobId}", [
        'status' => 'completed',
        'progress' => 100,
        'logs' => ['Audio extraction complete.'],
        'filename' => $filename,
        'fileSize' => '20 B',
        'timestamp' => now()->toISOString(),
    ], now()->addHour());

    $response = $this->getJson("/api/tools/{$jobId}/status");

    $response->assertSuccessful()->assertJsonPath('filename', $filename);
    $downloadUrl = $response->json('downloadUrl');
    expect($downloadUrl)->toBeString()->toContain("/api/tools/{$jobId}/file");
    $this->get($downloadUrl)->assertSuccessful();
    Storage::disk('public')->assertMissing('downloads/'.$filename);
});

test('returns 404 for expired tool jobs', function () {
    $response = $this->getJson('/api/tools/missing/status');

    $response->assertNotFound()->assertJson([
        'status' => 'failed',
        'progress' => 0,
        'logs' => [],
        'error' => 'not_found',
    ]);
});

test('queues image conversion with validated options', function () {
    Storage::fake('local');
    Bus::fake([ProcessImagesJob::class]);
    $image = UploadedFile::fake()->image('brand mark.png', 320, 180);

    $response = $this->from('/tool/img-convert')->post('/api/tools/img-convert/process', [
        'files' => [$image],
        'options' => json_encode([
            'converter' => [
                'format' => 'webp',
                'maintainTransparency' => true,
                'icoSizes' => [16, 32, 48],
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-convert')->assertSessionHas('jobId');
    $jobId = session('jobId');
    Storage::disk('local')->assertExists("tool-uploads/{$jobId}/0.png");
    Bus::assertDispatched(ProcessImagesJob::class, function (ProcessImagesJob $job) use ($jobId): bool {
        return $job->jobId === $jobId
            && $job->toolId === 'img-convert'
            && $job->inputs === [[
                'path' => "tool-uploads/{$jobId}/0.png",
                'name' => 'brand mark.png',
            ]]
            && $job->options['converter']['format'] === 'webp';
    });
});

test('queues multi-resolution ICO conversion', function () {
    Storage::fake('local');
    Bus::fake([ProcessImagesJob::class]);

    $response = $this->from('/tool/img-convert')->post('/api/tools/img-convert/process', [
        'files' => [UploadedFile::fake()->image('logo.png', 512, 512)],
        'options' => json_encode([
            'converter' => [
                'format' => 'ico',
                'maintainTransparency' => true,
                'icoSizes' => [24, 48, 64],
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-convert')->assertSessionHasNoErrors();
    Bus::assertDispatched(ProcessImagesJob::class, function (ProcessImagesJob $job): bool {
        return $job->options['converter']['format'] === 'ico'
            && $job->options['converter']['icoSizes'] === [24, 48, 64];
    });
});

test('requires at least one icon size for ICO conversion', function () {
    Bus::fake([ProcessImagesJob::class]);

    $response = $this->from('/tool/img-convert')->post('/api/tools/img-convert/process', [
        'files' => [UploadedFile::fake()->image('logo.png', 128, 128)],
        'options' => json_encode([
            'converter' => [
                'format' => 'ico',
                'maintainTransparency' => true,
                'icoSizes' => [],
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-convert')->assertSessionHasErrors([
        'options.converter.icoSizes' => 'Choose at least one icon size.',
    ]);
    Bus::assertNotDispatched(ProcessImagesJob::class);
});

test('rejects ICO sizes larger than 64 pixels', function () {
    Bus::fake([ProcessImagesJob::class]);

    $response = $this->from('/tool/img-convert')->post('/api/tools/img-convert/process', [
        'files' => [UploadedFile::fake()->image('logo.png', 128, 128)],
        'options' => json_encode([
            'converter' => [
                'format' => 'ico',
                'maintainTransparency' => true,
                'icoSizes' => [128],
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-convert')->assertSessionHasErrors([
        'options.converter.icoSizes.0' => 'Choose icon sizes from 16, 24, 32, 48, or 64 pixels.',
    ]);
    Bus::assertNotDispatched(ProcessImagesJob::class);
});

test('rejects unexpected image-processing options', function () {
    Bus::fake([ProcessImagesJob::class]);

    $response = $this->from('/tool/img-convert')->post('/api/tools/img-convert/process', [
        'files' => [UploadedFile::fake()->image('logo.png', 128, 128)],
        'options' => json_encode([
            'converter' => [
                'format' => 'png',
                'maintainTransparency' => true,
                'icoSizes' => [32],
                'command' => 'untrusted override',
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-convert')->assertSessionHasErrors('options.converter');
    Bus::assertNotDispatched(ProcessImagesJob::class);
});

test('queues multiple images for compression', function () {
    Storage::fake('local');
    Bus::fake([ProcessImagesJob::class]);

    $response = $this->from('/tool/img-compress')->post('/api/tools/img-compress/process', [
        'files' => [
            UploadedFile::fake()->image('first.jpg', 200, 100),
            UploadedFile::fake()->image('second.png', 100, 200),
        ],
        'options' => json_encode([
            'compressor' => [
                'compressionLevel' => 70,
                'targetSizeMB' => '0.5',
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-compress')->assertSessionHas('jobId');
    $jobId = session('jobId');
    Storage::disk('local')->assertExists("tool-uploads/{$jobId}/0.jpg");
    Storage::disk('local')->assertExists("tool-uploads/{$jobId}/1.png");
    Bus::assertDispatched(ProcessImagesJob::class, function (ProcessImagesJob $job): bool {
        return $job->toolId === 'img-compress'
            && count($job->inputs) === 2
            && $job->options['compressor']['compressionLevel'] === 70
            && $job->options['compressor']['targetSizeMB'] === '0.5';
    });
});

test('rejects files whose content is not an image', function () {
    Bus::fake([ProcessImagesJob::class]);

    $response = $this->from('/tool/img-convert')->post('/api/tools/img-convert/process', [
        'files' => [UploadedFile::fake()->create('renamed.png', 10, 'application/x-php')],
        'options' => json_encode([
            'converter' => [
                'format' => 'png',
                'maintainTransparency' => true,
                'icoSizes' => [32],
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-convert')->assertSessionHasErrors([
        'files.0' => 'Upload a supported JPG, PNG, WebP, BMP, GIF, or AVIF image.',
    ]);
    Bus::assertNotDispatched(ProcessImagesJob::class);
});

test('rejects more than five images', function () {
    Bus::fake([ProcessImagesJob::class]);
    $images = array_map(
        fn (int $index): UploadedFile => UploadedFile::fake()->image("image-{$index}.png", 20, 20),
        range(1, 6),
    );

    $response = $this->from('/tool/img-compress')->post('/api/tools/img-compress/process', [
        'files' => $images,
        'options' => json_encode([
            'compressor' => [
                'compressionLevel' => 75,
                'targetSizeMB' => null,
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-compress')->assertSessionHasErrors([
        'files' => 'Upload no more than five images at a time.',
    ]);
    Bus::assertNotDispatched(ProcessImagesJob::class);
});

test('rejects images larger than 25 MB', function () {
    Bus::fake([ProcessImagesJob::class]);
    $image = UploadedFile::fake()->image('large.png', 20, 20)->size(25_601);

    $response = $this->from('/tool/img-compress')->post('/api/tools/img-compress/process', [
        'files' => [$image],
        'options' => json_encode([
            'compressor' => [
                'compressionLevel' => 75,
                'targetSizeMB' => null,
            ],
        ]),
    ]);

    $response->assertRedirect('/tool/img-compress')->assertSessionHasErrors([
        'files.0' => 'Each image must not exceed 25 MB.',
    ]);
    Bus::assertNotDispatched(ProcessImagesJob::class);
});
