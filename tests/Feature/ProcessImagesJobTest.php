<?php

use App\Jobs\ProcessImagesJob;
use App\Utils\ImageProcessor;
use App\Utils\ToolJobCancellation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

test('does not process an image after cancellation is requested', function () {
    Storage::fake('local');
    $jobId = '01KIMAGECANCELLED000000000';
    $inputPath = "tool-uploads/{$jobId}/0.png";
    Storage::disk('local')->put($inputPath, imageFixture());
    ToolJobCancellation::request($jobId);
    $processor = Mockery::mock(ImageProcessor::class);
    $processor->shouldNotReceive('format', 'convert', 'compress');

    (new ProcessImagesJob(
        $jobId,
        'img-convert',
        [['path' => $inputPath, 'name' => 'sample.png']],
        ['converter' => [
            'format' => 'webp',
            'maintainTransparency' => true,
            'icoSizes' => [],
        ]],
    ))->handle($processor);

    Storage::disk('local')->assertMissing($inputPath);
    Storage::disk('local')->assertMissing("downloads/sample_{$jobId}.webp");
});

function imageFixture(
    string $format = 'png',
    int $width = 160,
    int $height = 90,
    int $quality = 95,
    int $pngCompression = 6,
): string {
    $image = imagecreatetruecolor($width, $height);
    $background = imagecolorallocate($image, 20, 120, 220);
    imagefill($image, 0, 0, $background);

    ob_start();

    match ($format) {
        'jpg' => imagejpeg($image, null, $quality),
        'webp' => imagewebp($image, null, $quality),
        default => imagepng($image, null, $pngCompression),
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
        ->displayFilename->toBe('sample.webp')
        ->previewType->toBe('image')
        ->expiresAt->toBeString();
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
    expect(Cache::get("tool_job_{$jobId}"))
        ->displayFilename->toBe('logo.ico');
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
        ->filename->toBe("photo_compressed_{$jobId}.jpg")
        ->displayFilename->toBe('photo_compressed.jpg');
});

test('reports megabyte output sizes without rounding them to a whole megabyte', function () {
    Storage::fake('local');
    $jobId = '01KIMAGEPRECISESIZE0000000';
    $inputPath = "tool-uploads/{$jobId}/0.png";
    Storage::disk('local')->put($inputPath, 'source');

    $processor = new class extends ImageProcessor
    {
        public function compress(
            string $inputPath,
            string $outputPath,
            int $compressionLevel,
            ?float $targetSizeMb,
        ): void {
            file_put_contents($outputPath, str_repeat('x', 1_894_352));
        }

        public function format(string $path): string
        {
            return 'png';
        }
    };

    (new ProcessImagesJob(
        $jobId,
        'img-compress',
        [['path' => $inputPath, 'name' => 'sample.png']],
        ['compressor' => [
            'compressionLevel' => 75,
            'targetSizeMB' => null,
        ]],
    ))->handle($processor);

    expect(Cache::get("tool_job_{$jobId}"))
        ->status->toBe('completed')
        ->fileSize->toBe('1.81 MB');
});

test('never returns a larger file after gentle compression', function (string $format) {
    Storage::fake('local');
    $jobId = "01KIMAGEGENTLE{$format}000000000";
    $inputPath = "tool-uploads/{$jobId}/0.{$format}";
    $outputPath = "downloads/already_optimized_compressed_{$jobId}.{$format}";
    $originalContents = imageFixture($format, 800, 600, quality: 20, pngCompression: 9);
    Storage::disk('local')->put($inputPath, $originalContents);

    (new ProcessImagesJob(
        $jobId,
        'img-compress',
        [['path' => $inputPath, 'name' => "already optimized.{$format}"]],
        ['compressor' => [
            'compressionLevel' => 10,
            'targetSizeMB' => null,
        ]],
    ))->handle(app(ImageProcessor::class));

    Storage::disk('local')->assertExists($outputPath);
    expect(Storage::disk('local')->size($outputPath))
        ->toBeLessThanOrEqual(strlen($originalContents));
})->with([
    'JPEG' => 'jpg',
    'PNG' => 'png',
    'WebP' => 'webp',
]);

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
        ->displayFilename->toBe('converted_images.zip')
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
