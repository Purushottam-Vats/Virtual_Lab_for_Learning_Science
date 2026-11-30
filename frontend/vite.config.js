import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// In development (and in `npm run preview`), requests to /api are forwarded to the Express backend, so the browser sees one
// origin and no CORS configuration is needed. The target can be set in frontend/.env (VITE_API_PROXY) or in the shell.

// Phase 6 (offline-first): vite-plugin-pwa generates the service worker with Workbox. Why not a hand-written worker?
// Vite gives every file a hashed name that changes with each build, including the lazy simulation chunks; Workbox builds the
// precache list from the real build output and removes old caches, which is the part that goes wrong in hand-written workers.
// The service worker is only built by `npm run build` (not in `npm run dev`); see README "Test offline mode".
const pwa = VitePWA({
  registerType: 'prompt',     // a new version waits until the student presses "Update now" (components/PwaPrompts.jsx)
  injectRegister: false,      // registration is done by src/pwa/register.js
  includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
  manifest: {
    name: 'Virtual Lab for Learning Science',
    short_name: 'Virtual Lab',
    description: 'Physics, Chemistry and Biology experiments for school students, online or offline.',
    lang: 'en',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    theme_color: '#2563eb',
    background_color: '#f8fafc',
    categories: ['education'],
    icons: [
      { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    // Precache: the app shell and every small chunk (all 9 simulations, the Kannada and Hindi dictionaries).
    globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
    // Big, rarely used chunks are NOT precached (they would make the first visit heavy): the 3D plant cell (three.js) and the PDF
    // library. They are cached the first time they are used instead (runtimeCaching below).
    globIgnores: ['**/PlantCell3D-*.js', '**/jspdf*.js', '**/html2canvas*.js', '**/purify*.js'],
    maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    navigateFallback: '/index.html',                // any page address opens the app shell, also offline
    navigateFallbackDenylist: [/^\/api\//],         // API addresses are never answered with the app shell
    runtimeCaching: [
      {
        // Catalogue GETs (subjects, experiment lists and details in every language): show the saved copy at once, refresh in
        // the background. Only these. /api/auth, /api/ai, /api/progress, /api/records, /api/sync and every other user's data
        // are never cached by the service worker (they fall through to the network).
        urlPattern: ({ url, request }) => request.method === 'GET' && url.origin === self.location.origin
          && (/^\/api\/subjects\/?$/.test(url.pathname) || /^\/api\/experiments(\/[^/]+)?\/?$/.test(url.pathname)),
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'vl-catalogue-v1', // also deleted on logout (src/offline/runtime.js)
          expiration: { maxEntries: 120, maxAgeSeconds: 30 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      {
        urlPattern: /\/assets\/(?:PlantCell3D|jspdf[^/]*|html2canvas[^/]*|purify[^/]*|index\.es)-[^/]+\.js$/,
        handler: 'CacheFirst',
        options: { cacheName: 'vl-lazy-chunks-v1', expiration: { maxEntries: 12 }, cacheableResponse: { statuses: [200] } },
      },
    ],
  },
  devOptions: { enabled: false },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_API_PROXY || process.env.VITE_API_PROXY || 'http://127.0.0.1:5000';
  return {
    plugins: [react(), ...(process.env.VITEST ? [] : [pwa])],
    server: { port: 5173, proxy: { '/api': { target, changeOrigin: true } } },
    preview: { port: 4173, proxy: { '/api': { target, changeOrigin: true } } },
    test: { environment: 'jsdom', globals: true, setupFiles: ['./src/setupTests.js'], css: false },
  };
});
