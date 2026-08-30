<?php

namespace App\Utils;

class StatusMessages
{
    private const MESSAGES = [
        'queued' => 'Your download has been queued and will start shortly.',
        'processing' => 'Downloading video from {platform}...',
        'downloading' => 'Downloading video ({progress}%)...',
        'processing_video' => 'Processing video file...',
        'moving_file' => 'Moving file to secure storage...',
        'generating_url' => 'Generating download link...',
        'completed' => 'Download completed successfully!',
        'failed' => 'Download failed. Please try again.',
        'invalid_url' => 'The provided URL is not supported.',
        'file_too_large' => 'Video exceeds 100MB limit.',
        'media_unavailable' => 'The video is unavailable.',
        'platform_error' => 'Error accessing {platform}.',
        'network_error' => 'Network error occurred.',
        'timeout' => 'Download timed out.',
        'queue_unavailable' => 'The media queue is temporarily unavailable. Please try again shortly.',
        'request_busy' => 'This media request is already being prepared. Please try again.',
        'output_missing' => 'The media processor did not produce a usable file.',
        'unsafe_output_path' => 'The media processor returned an invalid output path.',
        'storage_error' => 'The downloaded media could not be saved.',
        'yt_dlp_missing' => 'The media processor is unavailable.',
    ];

    private const LOG_MESSAGES = [
        'queued' => 'Job queued for processing',
        'processing' => 'Starting extraction from {platform}',
        'downloading' => 'Downloading and processing media...',
        'processing_video' => 'Processing downloaded file',
        'moving_file' => 'Moving file to storage',
        'generating_url' => 'Generating temporary URL',
        'completed' => 'Download completed successfully',
        'failed' => 'Download failed: {error}',
        'invalid_url' => 'URL validation failed',
        'file_too_large' => 'File size exceeds 100MB limit',
        'media_unavailable' => 'The video is unavailable, private, deleted, or restricted',
        'platform_error' => 'Platform API error: {error}',
        'network_error' => 'Network connectivity issue',
        'timeout' => 'Operation timed out',
        'queue_unavailable' => 'Media queue is unavailable',
        'request_busy' => 'A matching request is already being prepared',
        'output_missing' => 'Media processor did not return an output file',
        'unsafe_output_path' => 'Media processor returned an unsafe output path',
        'storage_error' => 'Unable to save media to storage',
        'yt_dlp_missing' => 'Media processor executable is unavailable',
    ];

    public static function getHumanMessage(string $status, array $context = []): string
    {
        $message = self::MESSAGES[$status] ?? 'Processing...';

        foreach ($context as $key => $value) {
            $message = str_replace('{'.$key.'}', $value, $message);
        }

        return $message;
    }

    public static function getLogMessage(string $status, array $context = []): string
    {
        $message = self::LOG_MESSAGES[$status] ?? 'Unknown status';

        foreach ($context as $key => $value) {
            $message = str_replace('{'.$key.'}', $value, $message);
        }

        return $message;
    }

    public static function getProgressMessage(int $progress): string
    {
        if ($progress < 20) {
            return 'Initializing download...';
        } elseif ($progress < 40) {
            return 'Connecting to platform...';
        } elseif ($progress < 60) {
            return 'Downloading video data...';
        } elseif ($progress < 80) {
            return 'Processing video file...';
        } elseif ($progress < 100) {
            return 'Finalizing download...';
        } else {
            return 'Download completed!';
        }
    }

    public static function getErrorMessage(string $errorType): string
    {
        $errors = [
            'invalid_url' => 'Please provide a valid URL from TikTok, YouTube, X (Twitter), or Instagram.',
            'file_too_large' => 'The video exceeds the 100MB size limit. Please try a shorter video.',
            'media_unavailable' => 'This video is unavailable, private, deleted, or restricted. Please try another public link.',
            'platform_error' => 'Unable to access the video. It may be private, deleted, or restricted.',
            'network_error' => 'Network connection failed. Please check your internet and try again.',
            'timeout' => 'The download took too long. Please try again.',
            'queue_unavailable' => 'The media queue is temporarily unavailable. Please try again shortly.',
            'request_busy' => 'This media request is already being prepared. Please try again.',
            'output_missing' => 'The video could not be prepared. Please try another link.',
            'unsafe_output_path' => 'The video could not be safely prepared.',
            'storage_error' => 'The downloaded video could not be saved. Please try again.',
            'yt_dlp_missing' => 'The media processor is temporarily unavailable.',
            'unknown' => 'An unexpected error occurred. Please try again.',
        ];

        return $errors[$errorType] ?? $errors['unknown'];
    }
}
