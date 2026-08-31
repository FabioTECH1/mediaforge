<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class DownloadResultController extends Controller
{
    public function __invoke(string $jobId): Response
    {
        return Inertia::render('DownloadResultPage', [
            'jobId' => $jobId,
        ]);
    }
}
