import { createRoot } from 'react-dom/client';
import { createInertiaApp, router } from '@inertiajs/react';
import { Toaster } from '@/components/ui/toaster';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import {
    initializeGoogleAnalytics,
    resolveGoogleAnalyticsMeasurementId,
    trackGoogleAnalyticsPageView,
} from '@/lib/analytics';

import '../css/app.css';

const googleAnalyticsMeasurementId = resolveGoogleAnalyticsMeasurementId(
    import.meta.env.VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID,
    import.meta.env.PROD,
);

if (googleAnalyticsMeasurementId) {
    initializeGoogleAnalytics(googleAnalyticsMeasurementId);
}

createInertiaApp({
    title: (title) => `${title} - MediaForge`,
    resolve: (name) => resolvePageComponent(`./Pages/${name}.tsx`, import.meta.glob('./Pages/**/*.tsx')),
    setup({ el, App, props }) {
        createRoot(el).render(
            <>
                <App {...props} />
                <Toaster />
            </>
        );

        if (googleAnalyticsMeasurementId) {
            trackGoogleAnalyticsPageView(window.location.href, document.title);

            router.on('navigate', (event) => {
                window.requestAnimationFrame(() => {
                    trackGoogleAnalyticsPageView(event.detail.page.url, document.title);
                });
            });
        }
    },
});
