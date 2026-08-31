<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders a refresh-safe page for a link download job', function () {
    $jobId = '01KDOWNLOADRESULTPAGE00000';

    $this->get("/download/result/{$jobId}")
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('DownloadResultPage')
            ->where('jobId', $jobId)
            ->where('ziggy.routes', fn ($routes): bool => array_key_exists('download.result', $routes->all()))
            ->where('ziggy.routes', fn ($routes): bool => array_key_exists('download.cancel', $routes->all()))
            ->where('ziggy.routes', fn ($routes): bool => array_key_exists('api.download.status', $routes->all())));
});
