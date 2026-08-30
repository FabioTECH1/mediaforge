const DEFAULT_GOOGLE_ANALYTICS_MEASUREMENT_ID = "G-GG1NHQ61KG";

type GoogleAnalyticsCommand = [command: string, ...parameters: unknown[]];

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...command: GoogleAnalyticsCommand) => void;
  }
}

export interface PageViewPayload {
  page_location: string;
  page_path: string;
  page_title: string;
}

let lastTrackedLocation: string | null = null;

export function resolveGoogleAnalyticsMeasurementId(
  configuredMeasurementId: string | undefined,
  isProduction: boolean,
): string | null {
  if (!isProduction) {
    return null;
  }

  const measurementId = configuredMeasurementId?.trim() || DEFAULT_GOOGLE_ANALYTICS_MEASUREMENT_ID;

  return /^G-[A-Z0-9]+$/.test(measurementId) ? measurementId : null;
}

export function createPageViewPayload(url: string, pageTitle: string): PageViewPayload {
  const parsedUrl = new URL(url);
  const pageLocation = `${parsedUrl.origin}${parsedUrl.pathname}`;

  return {
    page_location: pageLocation,
    page_path: parsedUrl.pathname,
    page_title: pageTitle,
  };
}

export function initializeGoogleAnalytics(measurementId: string): void {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag(...command: GoogleAnalyticsCommand): void {
    window.dataLayer.push(command);
  };

  window.gtag("js", new Date());
  window.gtag("config", measurementId, { send_page_view: false });

  if (document.querySelector(`script[data-google-analytics="${measurementId}"]`)) {
    return;
  }

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.dataset.googleAnalytics = measurementId;
  document.head.appendChild(script);
}

export function trackGoogleAnalyticsPageView(url: string, pageTitle: string): void {
  const absoluteUrl = new URL(url, window.location.origin).href;
  const payload = createPageViewPayload(absoluteUrl, pageTitle);

  if (payload.page_location === lastTrackedLocation) {
    return;
  }

  lastTrackedLocation = payload.page_location;
  window.gtag("event", "page_view", payload);
}
