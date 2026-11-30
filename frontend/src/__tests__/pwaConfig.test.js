// Static checks of the PWA set-up (no browser needed): manifest icons exist with the right size, and the service-worker rules
// cache only the catalogue. What the browser does with the service worker is in the manual Chrome checklist (README).
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const config = readFileSync(resolve(root, 'vite.config.js'), 'utf8');
const pngSize = (f) => { const b = readFileSync(resolve(root, 'public', f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('PWA configuration', () => {
  test('the manifest icons exist and are the declared sizes (192, 512, 512 maskable)', () => {
    expect(pngSize('pwa-192x192.png')).toEqual([192, 192]);
    expect(pngSize('pwa-512x512.png')).toEqual([512, 512]);
    expect(pngSize('pwa-maskable-512x512.png')).toEqual([512, 512]);
    expect(pngSize('apple-touch-icon.png')).toEqual([180, 180]);
    expect(existsSync(resolve(root, 'public/favicon.svg'))).toBe(true);
    for (const f of ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png']) expect(config).toContain(f);
    expect(config).toContain("purpose: 'maskable'");
  });
  test('installable: standalone display, start URL, scope and name are set; updates wait for the student', () => {
    for (const s of ["display: 'standalone'", "start_url: '/'", "scope: '/'", "short_name: 'Virtual Lab'", "registerType: 'prompt'"]) expect(config).toContain(s);
  });
  test('only catalogue GETs are cached at runtime; auth, AI, progress, records and sync are never mentioned as cacheable', () => {
    const code = config.replace(/\/\/.*$/gm, ''); // rules only, not the comments that explain them
    const rules = code.slice(code.indexOf('runtimeCaching: ['));
    expect(rules).toContain('vl-catalogue-v1');
    expect(rules).toContain('StaleWhileRevalidate');
    expect(rules).toMatch(/api\\\/subjects/);
    expect(rules).toMatch(/api\\\/experiments/);
    for (const forbidden of ['/api/auth', '/api/ai', '/api/progress', '/api/records', '/api/sync', 'api\\/auth', 'api\\/ai']) expect(rules).not.toContain(forbidden);
    expect(config).toContain("navigateFallbackDenylist: [/^\\/api\\//]"); // API addresses never get the app shell
  });
  test('big lazy chunks (3D plant cell, PDF library) are kept out of the precache and cached on first use', () => {
    expect(config).toContain("'**/PlantCell3D-*.js'");
    expect(config).toContain("'**/jspdf*.js'");
    expect(config).toContain("handler: 'CacheFirst'");
  });
  test('the service worker is registered only in production builds and never skips waiting on its own', () => {
    const reg = readFileSync(resolve(root, 'src/pwa/register.js'), 'utf8');
    expect(reg).toContain('import.meta.env.PROD');
    expect(reg).toContain("type: 'SKIP_WAITING'");
    expect(config).not.toContain('skipWaiting: true');
  });
});
