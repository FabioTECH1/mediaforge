<?php

use App\Http\Controllers\ToolController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::get('/', function () {
    return inertia('Index');
})->name('home');

Route::get('/tool/{toolId}', function ($toolId) {
    return inertia('ToolPage', ['toolId' => $toolId]);
})->whereIn('toolId', ['pdf-merge', 'img-convert', 'img-compress', 'vid-mp3'])
    ->name('tool.show');

Route::get('/404', function () {
    return inertia('NotFound');
})->name('not-found');

Route::prefix('api')->group(function () {
    Route::post('/tools/{toolId}/process', [ToolController::class, '__invoke'])
        ->middleware('throttle:tool-processing')
        ->name('api.tool.process');
    Route::get('/tools/{jobId}/status', [ToolController::class, 'status'])
        ->middleware('throttle:90,1')
        ->name('tools.status');
    Route::get('/tools/{jobId}/progress', [ToolController::class, 'progress'])
        ->middleware('throttle:90,1')
        ->name('tools.progress');
    Route::get('/tools/{jobId}/file', [ToolController::class, 'file'])
        ->middleware(['signed:relative', 'throttle:30,1'])
        ->name('tools.file');
});

Route::fallback(function () {
    return redirect()->route('not-found');
});
