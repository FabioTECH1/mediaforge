<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('download-processing', function (Request $request): Limit {
            return Limit::perMinute(5)
                ->by('download-processing:'.$request->ip())
                ->response(fn (Request $request, array $headers): JsonResponse => response()->json([
                    'status' => 'failed',
                    'message' => 'Too many download requests. Please wait a minute and try again.',
                    'error' => 'too_many_requests',
                ], 429, $headers));
        });

        RateLimiter::for('tool-processing', function (Request $request): Limit {
            return Limit::perMinute(10)
                ->by('tool-processing:'.$request->ip())
                ->response(fn (Request $request, array $headers): RedirectResponse => back()
                    ->withHeaders($headers)
                    ->withErrors([
                        'files' => 'Too many processing requests. Please wait a minute and try again.',
                    ]));
        });
    }
}
