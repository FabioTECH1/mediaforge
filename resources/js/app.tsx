import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/toaster';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { route } from 'ziggy-js';

import '../css/app.css';

// Declare global route function
declare global {
  interface Window {
    route: typeof route;
  }
}

createInertiaApp({
    title: (title) => `${title} - MediaForge`,
    resolve: (name) => resolvePageComponent(`./Pages/${name}.tsx`, import.meta.glob('./Pages/**/*.tsx')),
    setup({ el, App, props }) {
        // Initialize Ziggy with routes from Laravel
        if (props.initialPage.props.ziggy) {
            
            // Create a custom route function that uses the Laravel routes
            window.route = (name: string, params?: any, absolute?: boolean) => {
                return route(name, params, absolute, props.initialPage.props.ziggy as any);
            };
        }
        
        createRoot(el).render(
            <>
                <App {...props} />
                <Toaster />
            </>
        );
    },
});