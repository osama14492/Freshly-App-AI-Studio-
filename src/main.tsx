import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function cleanupStaleDevServiceWorkers() {
  try {
    if (typeof window === 'undefined') return;
    if ('caches' in window) {
      window.caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((n) => {
                if (n.includes('lcj-drinks-images-v2') || n.includes('lcj-drinks-menu-v2')) {
                  return false;
                }
                return (
                  n.includes('freshly') ||
                  n.includes('celiano') ||
                  n.includes('lcj-drinks-images-v1') ||
                  n.includes('lcj-drinks-menu-v1')
                );
              })
              .map((n) => window.caches.delete(n))
          )
        )
        .catch(() => {});
    }
    if (!('serviceWorker' in navigator)) return;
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
