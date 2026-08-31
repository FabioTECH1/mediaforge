<?php

use App\Http\Controllers\DownloadController;
use Illuminate\Support\Facades\Route;

Route::post('/download', [DownloadController::class, 'store'])
    ->middleware('throttle:download-processing')
    ->name('api.download.store');

Route::get('/download/{jobId}/status', [DownloadController::class, 'status'])
    ->middleware('throttle:90,1')
    ->name('api.download.status');

Route::get('/download/{jobId}/progress', [DownloadController::class, 'progress'])
    ->middleware('throttle:90,1')
    ->name('api.download.progress');

Route::get('/download/{jobId}/file', [DownloadController::class, 'file'])
    ->middleware(['signed:relative', 'throttle:30,1'])
    ->name('api.download.file');
