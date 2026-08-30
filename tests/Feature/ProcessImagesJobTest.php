<?php

use App\Jobs\ProcessImagesJob;
use App\Utils\ImageProcessor;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

function imageFixture(string $format = 'png', int $width = 160, int $height = 90): string
{
    $image = imagecreatetruecolor($width, $height);
    $background = imagecolorallocate($image, 20, 120, 220);
    imagefill($image, 0, 0, $background);

    ob_start();

    match ($format) {
        'jpg' => imagejpeg($image, null, 95),
        'webp' => imagewebp($image, null, 95),
        default => imagepng($image),
    };

    $contents = ob_get_clean();
    imagedestroy($image);

    return is_string($contents) ? $contents : '';
}

test('converts an image to WebP and removes the private source', function () {
    Storage::fake('local');
    $jobId = '01KIMAGECONVERTWEBP0000000';
    $inputPath = "tool-uploads/{$jobId}/0.png";
    $outputPath = "downloads/sample_{$jobId}.webp";
    Storage::disk('local')->put($inputPath, imageFixture());

    (new ProcessImagesJob(
        $jobId,
        'img-convert',
        [['path' => $inputPath, 'name' => 'sample.png']],
        ['converter' => [
            'format' => 'webp',
            'maintainTransparency' => true,
            'icoSizes' => [16, 32],
        ]],
    ))->handle(app(ImageProcessor::class));

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertExists($outputPath);
    expect(getimagesize(Storage::disk('local')->path($outputPath))['mime'])->toBe('image/webp');
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->progress->toBe(100)
        ->filename->toBe("sample_{$jobId}.webp")
        ->previewType->toBe('image');
});

test('creates a multi-resolution ICO with the selected sizes', function () {
    Storage::fake('local');
    $jobId = '01KIMAGECONVERTICO00000000';
    $inputPath = "tool-uploads/{$jobId}/0.png";
    $outputPath = "downloads/logo_{$jobId}.ico";
    Storage::disk('local')->put($inputPath, imageFixture(width: 512, height: 256));

    (new ProcessImagesJob(
        $jobId,
        'img-convert',
        [['path' => $inputPath, 'name' => 'logo.png']],
        ['converter' => [
            'format' => 'ico',
            'maintainTransparency' => true,
            'icoSizes' => [24, 48, 64],
        ]],
    ))->handle(app(ImageProcessor::class));

    $contents = Storage::disk('local')->get($outputPath);
    $header = unpack('vreserved/vtype/vcount', substr($contents, 0, 6));
    $widths = [ord($contents[6]), ord($contents[22]), ord($contents[38])];

    expect($header)->toBe(['reserved' => 0, 'type' => 1, 'count' => 3]);
    expect($widths)->toBe([24, 48, 64]);
    Storage::disk('local')->assertMissing($inputPath);
});

test('compresses a JPEG and records the resulting private file', function () {
    Storage::fake('local');
    $jobId = '01KIMAGECOMPRESSJPEG000000';
    $inputPath = "tool-uploads/{$jobId}/0.jpg";
    $outputPath = "downloads/photo_compressed_{$jobId}.jpg";
    Storage::disk('local')->put($inputPath, imageFixture('jpg', 800, 600));

    (new ProcessImagesJob(
        $jobId,
        'img-compress',
        [['path' => $inputPath, 'name' => 'photo.jpg']],
        ['compressor' => [
            'compressionLevel' => 75,
            'targetSizeMB' => null,
        ]],
    ))->handle(app(ImageProcessor::class));

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertExists($outputPath);
    expect(getimagesize(Storage::disk('local')->path($outputPath))['mime'])->toBe('image/jpeg');
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->filename->toBe("photo_compressed_{$jobId}.jpg");
});

test('packages multiple converted images into a ZIP archive', function () {
    Storage::fake('local');
    $jobId = '01KIMAGECONVERTZIP00000000';
    $firstPath = "tool-uploads/{$jobId}/0.png";
    $secondPath = "tool-uploads/{$jobId}/1.png";
    $outputPath = "downloads/converted_images_{$jobId}.zip";
    Storage::disk('local')->put($firstPath, imageFixture());
    Storage::disk('local')->put($secondPath, imageFixture(width: 90, height: 160));

    (new ProcessImagesJob(
        $jobId,
        'img-convert',
        [
            ['path' => $firstPath, 'name' => 'first.png'],
            ['path' => $secondPath, 'name' => 'second.png'],
        ],
        ['converter' => [
            'format' => 'jpg',
            'maintainTransparency' => false,
            'icoSizes' => [32],
        ]],
    ))->handle(app(ImageProcessor::class));

    $archive = new ZipArchive;
    expect($archive->open(Storage::disk('local')->path($outputPath)))->toBeTrue();
    expect($archive->numFiles)->toBe(2);
    expect($archive->getNameIndex(0))->toBe('first.jpg');
    expect($archive->getNameIndex(1))->toBe('second.jpg');
    $archive->close();
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->previewType->toBe('archive');
});

test('returns a stable error and cleans files when an image cannot be decoded', function () {
    Storage::fake('local');
    $jobId = '01KIMAGEDECODEFAILURE00000';
    $inputPath = "tool-uploads/{$jobId}/0.png";
    Storage::disk('local')->put($inputPath, 'not actually an image');

    (new ProcessImagesJob(
        $jobId,
        'img-convert',
        [['path' => $inputPath, 'name' => 'broken.png']],
        ['converter' => [
            'format' => 'png',
            'maintainTransparency' => true,
            'icoSizes' => [32],
        ]],
    ))->handle(app(ImageProcessor::class));

    Storage::disk('local')->assertMissing($inputPath);
    expect(Storage::disk('local')->allFiles('downloads'))->toBeEmpty();
    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('failed')
        ->error->toBe('image_processing_failed')
        ->message->toBe('One or more images could not be processed. Please try different files.');
});
