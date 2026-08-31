<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;
use Tighten\Ziggy\Ziggy;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        // Get all routes
        $ziggy = new Ziggy;
        $allRoutes = $ziggy->toArray()['routes'];

        // Filter routes - only include routes we want to expose to the client
        $exposedRoutes = [];
        $exposedRouteNames = [
            'home',
            'download.result',
            'download.cancel',
            'tool.show',
            'tool.result',
            'not-found',
            'api.download.store',
            'api.download.status',
            'api.download.progress',
            'api.tool.process',
            'tools.status',
            'tools.progress',
            'tools.cancel',
        ];

        foreach ($exposedRouteNames as $routeName) {
            if (isset($allRoutes[$routeName])) {
                $exposedRoutes[$routeName] = $allRoutes[$routeName];
            }
        }

        return array_merge(parent::share($request), [
            'ziggy' => array_merge($ziggy->toArray(), [
                'routes' => $exposedRoutes,
                'location' => $request->url(),
            ]),
            'flash' => [
                'jobId' => $request->session()->get('jobId'),
                'message' => $request->session()->get('message'),
            ],
        ]);

    }
}
