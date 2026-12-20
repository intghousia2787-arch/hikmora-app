import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register lightweight Qalbi OS Service Worker (/sw.js) without interfering with Firebase or dev modules
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let refreshingForSwUpdate = false;
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshingForSwUpdate) return;
    refreshingForSwUpdate = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        void registration.update().catch(() => {
          // Ignore transient network errors while checking for updates
        });
      })
      .catch(() => {
        // Ignore if Service Workers are restricted in embedded preview contexts
      });
  });
}

// Tier 1 Google Maps Platform quota/auth failure detection (module root before React render)
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
