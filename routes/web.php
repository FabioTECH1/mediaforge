<?php

use App\Http\Controllers\DownloadController;
use App\Http\Controllers\ToolController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::get('/', function () {
    return inertia('Index');
})->name('home');

Route::get('/tool/{toolId}', function ($toolId) {
    return inertia('ToolPage', ['toolId' => $toolId]);
})->name('tool.show');

Route::get('/404', function () {
    return inertia('NotFound');
})->name('not-found');

// API routes
Route::post('/api/download', DownloadController::class)->name('api.download');
Route::post('/api/tools/{toolId}/process', [ToolController::class, '__invoke'])->name('api.tool.process');
Route::get('/api/tools/{jobId}/status', [ToolController::class, 'status'])->name('tools.status');
Route::get('/api/tools/{jobId}/progress', [ToolController::class, 'progress'])->name('tools.progress');

// Fallback for 404
Route::fallback(function () {
    return redirect()->route('not-found');
});

// TOOLS routes (API) - exposed to Ziggy
Route::middleware(['ziggy:tools'])->prefix('api')->group(function () {
    Route::post('/download', [DownloadController::class, '__invoke'])->name('api.download');
    Route::post('/tools/{toolId}/process', [ToolController::class, '__invoke'])->name('api.tool.process');

    // Status and progress endpoints for polling
    Route::get('/tools/{jobId}/status', [ToolController::class, 'status'])->name('tools.status');
    Route::get('/tools/{jobId}/progress', [ToolController::class, 'progress'])->name('tools.progress');
});

// UNPROTECTED routes (hidden from Ziggy)
// Any future admin/internal routes go here without middleware
