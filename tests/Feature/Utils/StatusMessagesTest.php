<?php

use App\Utils\StatusMessages;

test('getHumanMessage returns correct messages', function (string $status, array $context, string $expected) {
    expect(StatusMessages::getHumanMessage($status, $context))->toBe($expected);
})->with([
    'queued status' => ['queued', [], 'Your download has been queued and will start shortly.'],
    'processing status with platform' => ['processing', ['platform' => 'YouTube'], 'Downloading video from YouTube...'],
    'processing status without platform' => ['processing', [], 'Downloading video from {platform}...'],
    'downloading status' => ['downloading', [], 'Downloading video...'],
    'completed status' => ['completed', [], 'Download completed successfully!'],
    'failed status' => ['failed', [], 'Download failed. Please try again.'],
    'unknown status' => ['unknown', [], 'Processing...'],
]);

test('getLogMessage returns correct log messages', function (string $status, array $context, string $expected) {
    expect(StatusMessages::getLogMessage($status, $context))->toBe($expected);
})->with([
    'queued log' => ['queued', [], 'Job queued for processing'],
    'failed log with error' => ['failed', ['error' => 'network_error'], 'Download failed: network_error'],
    'unknown log status' => ['unknown', [], 'Unknown status'],
]);

test('getProgressMessage returns appropriate messages based on progress', function (int $progress, string $expectedPrefix) {
    $message = StatusMessages::getProgressMessage($progress);

    expect($message)->toBeString();
    expect($message)->toContain($expectedPrefix);
})->with([
    'low progress' => [10, 'Initializing'],
    'medium progress' => [30, 'Connecting'],
    'high progress' => [70, 'Processing'],
    'near completion' => [90, 'Finalizing'],
    'completed' => [100, 'Download completed'],
]);

test('getErrorMessage returns user-friendly error messages', function (string $errorType, string $expectedMessage) {
    expect(StatusMessages::getErrorMessage($errorType))->toBe($expectedMessage);
})->with([
    'invalid_url error' => [
        'invalid_url',
        'Please provide a valid URL from TikTok, YouTube, X (Twitter), or Instagram.',
    ],
    'file_too_large error' => [
        'file_too_large',
        'The video exceeds the 100MB size limit. Please try a shorter video.',
    ],
    'media_unavailable error' => [
        'media_unavailable',
        'This video is unavailable, private, deleted, or restricted. Please try another public link.',
    ],
    'platform_error error' => [
        'platform_error',
        'Unable to access the video. It may be private, deleted, or restricted.',
    ],
    'network_error error' => [
        'network_error',
        'Network connection failed. Please check your internet and try again.',
    ],
    'timeout error' => [
        'timeout',
        'The download took too long. Please try again.',
    ],
    'unknown error type' => [
        'unknown_error',
        'An unexpected error occurred. Please try again.',
    ],
]);

test('context variables are replaced in messages', function () {
    $message = StatusMessages::getHumanMessage('processing', ['platform' => 'TikTok']);
    expect($message)->toBe('Downloading video from TikTok...');

    $logMessage = StatusMessages::getLogMessage('platform_error', ['error' => 'API rate limit']);
    expect($logMessage)->toBe('Platform API error: API rate limit');
});

test('progress message boundaries are correct', function () {
    expect(StatusMessages::getProgressMessage(0))->toContain('Initializing');
    expect(StatusMessages::getProgressMessage(19))->toContain('Initializing');
    expect(StatusMessages::getProgressMessage(20))->toContain('Connecting');
    expect(StatusMessages::getProgressMessage(39))->toContain('Connecting');
    expect(StatusMessages::getProgressMessage(40))->toContain('Downloading');
    expect(StatusMessages::getProgressMessage(59))->toContain('Downloading');
    expect(StatusMessages::getProgressMessage(60))->toContain('Processing');
    expect(StatusMessages::getProgressMessage(79))->toContain('Processing');
    expect(StatusMessages::getProgressMessage(80))->toContain('Finalizing');
    expect(StatusMessages::getProgressMessage(99))->toContain('Finalizing');
    expect(StatusMessages::getProgressMessage(100))->toBe('Download completed!');
});
