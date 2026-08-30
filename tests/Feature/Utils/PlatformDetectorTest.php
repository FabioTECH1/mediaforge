<?php

use App\Utils\PlatformDetector;

test('detects tiktok urls correctly', function (string $url, bool $expectedValid) {
    $result = PlatformDetector::detect($url);

    expect($result['valid'])->toBe($expectedValid);

    if ($expectedValid) {
        expect($result['platform'])->toBe('tiktok');
        expect($result['name'])->toBe('TikTok');
    }
})->with([
    'tiktok video url' => ['https://www.tiktok.com/@user/video/123456789', true],
    'tiktok video with query params' => ['https://www.tiktok.com/@user/video?id=123456789', true],
    'tiktok t format' => ['https://www.tiktok.com/t/abc123/123456789', true],
    'vm.tiktok short url' => ['https://vm.tiktok.com/abc123/', true],
    'invalid tiktok url' => ['https://tiktok.com/@user', false],
]);

test('detects youtube urls correctly', function (string $url, bool $expectedValid) {
    $result = PlatformDetector::detect($url);

    expect($result['valid'])->toBe($expectedValid);

    if ($expectedValid) {
        expect($result['platform'])->toBe('youtube');
        expect($result['name'])->toBe('YouTube');
    }
})->with([
    'youtube watch url' => ['https://www.youtube.com/watch?v=abcdefg', true],
    'youtu.be short url' => ['https://youtu.be/abcdefg', true],
    'youtube shorts url' => ['https://www.youtube.com/shorts/abcdefg', true],
    'youtube embed url' => ['https://www.youtube.com/embed/abcdefg', true],
    'youtube mobile url' => ['https://m.youtube.com/watch?v=abcdefg', true],
    'invalid youtube url' => ['https://youtube.com/user/channel', false],
]);

test('detects instagram urls correctly', function (string $url, bool $expectedValid) {
    $result = PlatformDetector::detect($url);

    expect($result['valid'])->toBe($expectedValid);

    if ($expectedValid) {
        expect($result['platform'])->toBe('instagram');
        expect($result['name'])->toBe('Instagram');
    }
})->with([
    'instagram post url' => ['https://www.instagram.com/p/ABC123/', true],
    'instagram reel url' => ['https://www.instagram.com/reel/ABC123', true],
    'instagram tv url' => ['https://www.instagram.com/tv/ABC123/', true],
    'instagram reels url' => ['https://www.instagram.com/reels/ABC123/', true],
    'invalid instagram url' => ['https://instagram.com/user/', false],
]);

test('detects twitter/x urls correctly', function (string $url, bool $expectedValid) {
    $result = PlatformDetector::detect($url);

    expect($result['valid'])->toBe($expectedValid);

    if ($expectedValid) {
        expect($result['platform'])->toBe('twitter');
        expect($result['name'])->toBe('X (Twitter)');
    }
})->with([
    'twitter status url' => ['https://twitter.com/user/status/123456789', true],
    'twitter status with query params' => ['https://twitter.com/user/status?id=123456789', true],
    'x.com status url' => ['https://x.com/user/status/123456789', true],
    'x.com status with query params' => ['https://x.com/user/status?id=123456789', true],
    'invalid twitter url' => ['https://twitter.com/user', false],
]);

test('returns generic for unsupported urls', function (string $url) {
    $result = PlatformDetector::detect($url);

    expect($result['valid'])->toBeFalse();
    expect($result['platform'])->toBe('generic');
    expect($result['name'])->toBe('Generic');
})->with([
    'generic http url' => ['https://example.com/video.mp4'],
    'generic http url without video' => ['https://example.com/page'],
    'invalid url format' => ['not-a-url'],
    'supported domain in query string' => ['https://example.com/?next=https://youtube.com/watch?v=abcdefg'],
    'shell substitution in supported url' => ['https://youtube.com/watch?v=abcdefg'.chr(36).'(id)'],
    'insecure supported url' => ['http://youtube.com/watch?v=abcdefg'],
]);

test('validate method returns correct boolean', function (string $url, bool $expected) {
    expect(PlatformDetector::validate($url))->toBe($expected);
})->with([
    'valid tiktok' => ['https://www.tiktok.com/@user/video/123456789', true],
    'valid youtube' => ['https://www.youtube.com/watch?v=abcdefg', true],
    'invalid url' => ['https://example.com/video.mp4', false],
]);

test('getSupportedPlatforms returns all platforms', function () {
    $platforms = PlatformDetector::getSupportedPlatforms();

    expect($platforms)->toBeArray();
    expect($platforms)->toContain('TikTok');
    expect($platforms)->toContain('YouTube');
    expect($platforms)->toContain('Instagram');
    expect($platforms)->toContain('X (Twitter)');
});

test('getPlatformName returns correct name', function (string $platform, string $expectedName) {
    expect(PlatformDetector::getPlatformName($platform))->toBe($expectedName);
})->with([
    'tiktok' => ['tiktok', 'TikTok'],
    'youtube' => ['youtube', 'YouTube'],
    'instagram' => ['instagram', 'Instagram'],
    'twitter' => ['twitter', 'X (Twitter)'],
    'unknown platform' => ['unknown', 'Unknown'],
]);
