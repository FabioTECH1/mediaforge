<?php

namespace App\Utils;

class PlatformDetector
{
    /** @var array<string, string> */
    private const PLATFORM_NAMES = [
        'tiktok' => 'TikTok',
        'youtube' => 'YouTube',
        'instagram' => 'Instagram',
        'twitter' => 'X (Twitter)',
    ];

    /** @var array<string, string> */
    private const HOST_PLATFORMS = [
        'tiktok.com' => 'tiktok',
        'www.tiktok.com' => 'tiktok',
        'm.tiktok.com' => 'tiktok',
        'vm.tiktok.com' => 'tiktok',
        'vt.tiktok.com' => 'tiktok',
        'youtube.com' => 'youtube',
        'www.youtube.com' => 'youtube',
        'm.youtube.com' => 'youtube',
        'youtu.be' => 'youtube',
        'instagram.com' => 'instagram',
        'www.instagram.com' => 'instagram',
        'twitter.com' => 'twitter',
        'www.twitter.com' => 'twitter',
        'mobile.twitter.com' => 'twitter',
        'x.com' => 'twitter',
        'www.x.com' => 'twitter',
        'mobile.x.com' => 'twitter',
    ];

    /**
     * @return array{platform: string, name: string, valid: bool}
     */
    public static function detect(string $url): array
    {
        $parts = parse_url(trim($url));

        if (! is_array($parts) || strtolower($parts['scheme'] ?? '') !== 'https') {
            return self::unsupported();
        }

        if (isset($parts['user']) || isset($parts['pass']) || (isset($parts['port']) && $parts['port'] !== 443)) {
            return self::unsupported();
        }

        $host = strtolower(rtrim($parts['host'] ?? '', '.'));
        $platform = self::HOST_PLATFORMS[$host] ?? null;

        if ($platform === null || ! self::hasSupportedMediaPath($platform, $host, $parts)) {
            return self::unsupported();
        }

        return [
            'platform' => $platform,
            'name' => self::PLATFORM_NAMES[$platform],
            'valid' => true,
        ];
    }

    public static function validate(string $url): bool
    {
        return self::detect($url)['valid'];
    }

    /** @return array<int, string> */
    public static function getSupportedPlatforms(): array
    {
        return array_values(self::PLATFORM_NAMES);
    }

    public static function getPlatformName(string $platform): string
    {
        return self::PLATFORM_NAMES[$platform] ?? 'Unknown';
    }

    /**
     * @param  array<string, mixed>  $parts
     */
    private static function hasSupportedMediaPath(string $platform, string $host, array $parts): bool
    {
        $path = $parts['path'] ?? '/';
        parse_str($parts['query'] ?? '', $query);

        return match ($platform) {
            'youtube' => self::isYouTubeMediaPath($host, $path, $query),
            'tiktok' => self::isTikTokMediaPath($host, $path, $query),
            'instagram' => preg_match('#^/(?:p|reel|reels|tv)/[A-Za-z0-9_-]+/?$#', $path) === 1,
            'twitter' => preg_match('#^/[A-Za-z0-9_]+/status/\d+/?$#', $path) === 1
                || (preg_match('#^/[A-Za-z0-9_]+/status/?$#', $path) === 1 && self::isNumericId($query['id'] ?? null)),
            default => false,
        };
    }

    /**
     * @param  array<string, mixed>  $query
     */
    private static function isYouTubeMediaPath(string $host, string $path, array $query): bool
    {
        if ($host === 'youtu.be') {
            return preg_match('#^/[A-Za-z0-9_-]{6,64}/?$#', $path) === 1;
        }

        if ($path === '/watch') {
            return self::isMediaId($query['v'] ?? null);
        }

        return preg_match('#^/(?:shorts|embed)/[A-Za-z0-9_-]{6,64}/?$#', $path) === 1;
    }

    /**
     * @param  array<string, mixed>  $query
     */
    private static function isTikTokMediaPath(string $host, string $path, array $query): bool
    {
        if (in_array($host, ['vm.tiktok.com', 'vt.tiktok.com'], true)) {
            return preg_match('#^/[A-Za-z0-9_-]+/?$#', $path) === 1;
        }

        return preg_match('#^/@[A-Za-z0-9_.-]+/video/\d+/?$#', $path) === 1
            || (preg_match('#^/@[A-Za-z0-9_.-]+/video/?$#', $path) === 1 && self::isNumericId($query['id'] ?? null))
            || preg_match('#^/t/[A-Za-z0-9_-]+/\d+/?$#', $path) === 1;
    }

    private static function isMediaId(mixed $value): bool
    {
        return is_string($value) && preg_match('/^[A-Za-z0-9_-]{6,64}$/', $value) === 1;
    }

    private static function isNumericId(mixed $value): bool
    {
        return is_string($value) && preg_match('/^\d+$/', $value) === 1;
    }

    /**
     * @return array{platform: string, name: string, valid: false}
     */
    private static function unsupported(): array
    {
        return [
            'platform' => 'generic',
            'name' => 'Generic',
            'valid' => false,
        ];
    }
}
