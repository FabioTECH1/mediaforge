<?php

namespace App\Utils;

use GdImage;
use RuntimeException;

class ImageProcessor
{
    /**
     * @param  array<int, int>  $iconSizes
     */
    public function convert(
        string $inputPath,
        string $outputPath,
        string $format,
        bool $maintainTransparency,
        array $iconSizes = [],
    ): void {
        $source = $this->load($inputPath);

        try {
            if ($format === 'ico') {
                $this->writeIcon($source, $outputPath, $iconSizes, $maintainTransparency);

                return;
            }

            $supportsTransparency = in_array($format, ['png', 'webp', 'avif'], true);
            $canvas = $this->copyToCanvas($source, $maintainTransparency && $supportsTransparency);

            try {
                $contents = $this->encode($canvas, $format, quality: 90, pngCompression: 6);
                $this->write($outputPath, $contents);
            } finally {
                imagedestroy($canvas);
            }
        } finally {
            imagedestroy($source);
        }
    }

    public function compress(
        string $inputPath,
        string $outputPath,
        int $compressionLevel,
        ?float $targetSizeMb,
    ): void {
        $originalContents = @file_get_contents($inputPath);

        if (! is_string($originalContents)) {
            throw new RuntimeException('The source image could not be read.');
        }

        $source = $this->load($inputPath);
        $format = $this->format($inputPath);
        $canvas = $this->copyToCanvas($source, $format !== 'jpg');

        try {
            if ($format === 'png') {
                $pngCompression = 6 + (int) round($compressionLevel / 100 * 3);
                $contents = $this->encode($canvas, 'png', pngCompression: $pngCompression);
            } else {
                $quality = max(10, 100 - (int) round($compressionLevel * 0.75));
                $targetBytes = $targetSizeMb === null ? null : (int) round($targetSizeMb * 1024 * 1024);
                $contents = $this->encodeToTarget($canvas, $format, $quality, $targetBytes);
            }

            if (strlen($contents) >= strlen($originalContents)) {
                $contents = $originalContents;
            }

            $this->write($outputPath, $contents);
        } finally {
            imagedestroy($canvas);
            imagedestroy($source);
        }
    }

    public function format(string $path): string
    {
        $details = @getimagesize($path);
        $mime = is_array($details) ? ($details['mime'] ?? null) : null;

        return match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/avif' => 'avif',
            default => throw new RuntimeException('The source image format is unsupported.'),
        };
    }

    private function load(string $path): GdImage
    {
        $contents = @file_get_contents($path);
        $image = is_string($contents) ? @imagecreatefromstring($contents) : false;

        if (! $image instanceof GdImage) {
            throw new RuntimeException('The source image could not be decoded.');
        }

        return $this->orient($image, $path);
    }

    private function orient(GdImage $image, string $path): GdImage
    {
        $details = @getimagesize($path);

        if (($details['mime'] ?? null) !== 'image/jpeg' || ! function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($path);
        $orientation = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;
        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $image;
        }

        $rotated = imagerotate($image, $angle, 0);

        if (! $rotated instanceof GdImage) {
            return $image;
        }

        imagedestroy($image);

        return $rotated;
    }

    private function copyToCanvas(GdImage $source, bool $transparent): GdImage
    {
        $width = imagesx($source);
        $height = imagesy($source);
        $canvas = $this->canvas($width, $height, $transparent);
        imagecopy($canvas, $source, 0, 0, 0, 0, $width, $height);

        return $canvas;
    }

    private function canvas(int $width, int $height, bool $transparent): GdImage
    {
        $canvas = imagecreatetruecolor($width, $height);

        if (! $canvas instanceof GdImage) {
            throw new RuntimeException('The output image could not be allocated.');
        }

        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        $background = $transparent
            ? imagecolorallocatealpha($canvas, 0, 0, 0, 127)
            : imagecolorallocate($canvas, 255, 255, 255);
        imagefill($canvas, 0, 0, $background);

        return $canvas;
    }

    private function resizeContained(GdImage $source, int $size, bool $transparent): GdImage
    {
        $canvas = $this->canvas($size, $size, $transparent);
        $sourceWidth = imagesx($source);
        $sourceHeight = imagesy($source);
        $scale = min($size / $sourceWidth, $size / $sourceHeight);
        $width = max(1, (int) round($sourceWidth * $scale));
        $height = max(1, (int) round($sourceHeight * $scale));
        $x = (int) floor(($size - $width) / 2);
        $y = (int) floor(($size - $height) / 2);

        imagecopyresampled(
            $canvas,
            $source,
            $x,
            $y,
            0,
            0,
            $width,
            $height,
            $sourceWidth,
            $sourceHeight,
        );

        return $canvas;
    }

    /**
     * @param  array<int, int>  $sizes
     */
    private function writeIcon(GdImage $source, string $outputPath, array $sizes, bool $transparent): void
    {
        $sizes = array_values(array_unique($sizes));
        sort($sizes);

        if ($sizes === []) {
            throw new RuntimeException('At least one icon size is required.');
        }

        $images = [];

        foreach ($sizes as $size) {
            $canvas = $this->resizeContained($source, $size, $transparent);

            try {
                $images[] = [
                    'size' => $size,
                    'contents' => $this->encode($canvas, 'png', pngCompression: 9),
                ];
            } finally {
                imagedestroy($canvas);
            }
        }

        $header = pack('vvv', 0, 1, count($images));
        $entries = '';
        $payload = '';
        $offset = 6 + (count($images) * 16);

        foreach ($images as $image) {
            $length = strlen($image['contents']);
            $entries .= pack('C4v2V2', $image['size'], $image['size'], 0, 0, 1, 32, $length, $offset);
            $payload .= $image['contents'];
            $offset += $length;
        }

        $this->write($outputPath, $header.$entries.$payload);
    }

    private function encodeToTarget(GdImage $image, string $format, int $quality, ?int $targetBytes): string
    {
        $contents = $this->encode($image, $format, quality: $quality);

        while ($targetBytes !== null && strlen($contents) > $targetBytes && $quality > 10) {
            $quality = max(10, $quality - 5);
            $contents = $this->encode($image, $format, quality: $quality);
        }

        return $contents;
    }

    private function encode(
        GdImage $image,
        string $format,
        int $quality = 90,
        int $pngCompression = 6,
    ): string {
        ob_start();

        $encoded = match ($format) {
            'jpg' => imagejpeg($image, null, $quality),
            'png' => imagepng($image, null, $pngCompression),
            'webp' => imagewebp($image, null, $quality),
            'avif' => function_exists('imageavif') && imageavif($image, null, $quality),
            default => false,
        };

        $contents = ob_get_clean();

        if (! $encoded || ! is_string($contents) || $contents === '') {
            throw new RuntimeException('The output image could not be encoded.');
        }

        return $contents;
    }

    private function write(string $path, string $contents): void
    {
        if (file_put_contents($path, $contents) === false) {
            throw new RuntimeException('The output image could not be written.');
        }
    }
}
