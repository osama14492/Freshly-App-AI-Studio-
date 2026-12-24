import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function cleanupStaleDevServiceWorkers() {
  try {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) =>
        Promise.all(
          regs
            .filter((r) => {
              const url =
                r.active?.scriptURL ||
                r.waiting?.scriptURL ||
                r.installing?.scriptURL ||
                '';
              return url.includes('dev-sw.js');
            })
            .map((r) => r.unregister())
        )
      )
      .catch(() => {});
  } catch {
    // Ignore ServiceWorker denial inside sandboxed or cookie-blocked iframes
  }
}

cleanupStaleDevServiceWorkers();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App mode="customer" />
  </ErrorBoundary>
);
