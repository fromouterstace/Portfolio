import posthog from "posthog-js";

type AnalyticsData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: {
      track(name: string, data?: AnalyticsData): void;
    };
  }
}

// Pass posthogData when PostHog should receive different properties than umami,
// for example to leave a person's name out.
export function trackEvent(
  name: string,
  data?: AnalyticsData,
  posthogData: AnalyticsData | undefined = data,
): void {
  if (typeof window === "undefined") return;

  try {
    window.umami?.track(name, data);
  } catch {
    // Analytics must never break the app.
  }

  try {
    // Not loaded when the PostHog variables are unset (see main.tsx).
    if (posthog.__loaded) posthog.capture(name, posthogData);
  } catch {
    // Analytics must never break the app.
  }
}
