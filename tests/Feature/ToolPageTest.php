<?php

use Inertia\Testing\AssertableInertia as Assert;

test('renders the available PDF merge and split utility', function () {
    $response = $this->get('/tool/pdf-merge');

    $response->assertSuccessful()->assertInertia(fn (Assert $page) => $page
        ->component('ToolPage')
        ->where('toolId', 'pdf-merge'));
});

test('redirects coming soon PDF utilities away from their tool routes', function (string $toolId) {
    $response = $this->get("/tool/{$toolId}");

    $response->assertRedirect('/404');
})->with(['pdf-csv', 'pdf-text']);
