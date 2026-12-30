import posthog from 'posthog-js';
import { createRoot } from 'react-dom/client';

import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';

import './index.css';

const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN;
const posthogHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST;

if (posthogToken && posthogHost) {
  posthog.init(posthogToken, {
    api_host: posthogHost,
    defaults: '2026-08-30',
    capture_exceptions: true,
    logs: {
      serviceName: 'portfolio-web',
      environment: import.meta.env.MODE,
    },
  });
  posthog.logger.info('portfolio app started');
} else if (import.meta.env.DEV) {
  const missing = posthogToken
    ? 'VITE_PUBLIC_POSTHOG_HOST'
    : 'VITE_PUBLIC_POSTHOG_PROJECT_TOKEN';
  // Thrown on a later tick so the error is loud but the app still renders.
  setTimeout(() => {
    throw new Error(
      `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
    );
  });
}

createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
    // Caught errors never reach window.onerror, so autocapture misses them.
    if (posthogToken && posthogHost) {
      posthog.captureException(error);
      // Only the error class: messages can carry data.
      posthog.logger.error('portfolio render error caught', {
        error_name: error instanceof Error ? error.name : typeof error,
      });
    }
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
