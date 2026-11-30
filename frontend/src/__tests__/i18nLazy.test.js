// Kannada and Hindi are downloaded only when chosen; English is always there and is the fallback.
import { DICTIONARIES, isLoaded, loadDictionary, translate } from '../translations';

describe('lazy dictionaries', () => {
  test('English is always loaded; loading kn/hi is idempotent and makes them available', async () => {
    expect(isLoaded('en')).toBe(true);
    await loadDictionary('kn'); await loadDictionary('kn'); await loadDictionary('hi');
    expect(isLoaded('kn') && isLoaded('hi')).toBe(true);
    expect(translate('kn', 'conn.offline')).toBe('ಆಫ್‌ಲೈನ್');
    expect(translate('hi', 'conn.offline')).toBe('ऑफ़लाइन');
  });
  test('an unknown language or an unloaded dictionary falls back to English instead of breaking', async () => {
    const saved = DICTIONARIES.kn;
    DICTIONARIES.kn = null; // as if the Kannada file had not been downloaded yet (e.g. first visit while offline)
    try {
      expect(translate('kn', 'conn.offline')).toBe('Offline');
      await expect(loadDictionary('xx')).resolves.toBeUndefined();
    } finally { DICTIONARIES.kn = saved; }
  });
  test('every new Phase 6 key exists in all three languages with the same {placeholders}', () => {
    const ph = (s) => (s.match(/\{(\w+)\}/g) || []).sort().join();
    for (const k of Object.keys(DICTIONARIES.en)) {
      expect(DICTIONARIES.kn[k], `kn ${k}`).toBeTruthy();
      expect(DICTIONARIES.hi[k], `hi ${k}`).toBeTruthy();
      expect(ph(DICTIONARIES.kn[k])).toBe(ph(DICTIONARIES.en[k]));
      expect(ph(DICTIONARIES.hi[k])).toBe(ph(DICTIONARIES.en[k]));
    }
  });
});
