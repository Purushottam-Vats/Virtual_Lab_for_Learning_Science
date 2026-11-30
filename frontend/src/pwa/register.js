// Registers the service worker (production builds only) and tells the app when a new version is waiting.
// The new version is NEVER activated by itself: the page reloads only after the student presses "Update now"
// (and after screens with typed text have saved it - see offline/flushRegistry.js).
import { flushAll } from '../offline/flushRegistry';

const listeners = new Set();
let waiting = null;
let registration = null;

export const onUpdateReady = (fn) => { listeners.add(fn); if (waiting) fn(true); return () => listeners.delete(fn); };
const announce = (w) => { waiting = w; listeners.forEach((fn) => fn(!!w)); };

export async function registerServiceWorker() {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    const watch = (reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) announce(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) announce(reg.waiting || worker);
        });
      });
    };
    watch(registration);
    // look for a new version when the app is opened again and every hour
    const check = () => registration.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 60 * 60 * 1000);
    return registration;
  } catch {
    return null; // the app works without a service worker, just not offline
  }
}

// Returns false (and does nothing) if a screen could not save what is being typed.
export async function applyUpdate() {
  if (!waiting) return true;
  if (!(await flushAll())) return false;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
  return true;
}
