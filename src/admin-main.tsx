import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

try {
  const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;
  if (!import.meta.env.DEV && isTopLevelWindow) {
    registerSW({ immediate: true });
  }
} catch {
  // Ignore SW registration errors in restricted contexts
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App mode="admin" />
  </ErrorBoundary>
);
