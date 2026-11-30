import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { loadDictionary } from './translations';
import { resetOfflineForTests } from './offline/runtime';

// The first test that opens a simulation also downloads its lazy chunk, which on a slow disk (e.g. OneDrive) can take longer than the
// default 1 s wait of findBy*/waitFor. This only makes the tests more patient; it does not change what they check.
configure({ asyncUtilTimeout: 4000 });

// Kannada and Hindi load lazily in the app; the tests use them synchronously, so load them once up front.
await loadDictionary('kn');
await loadDictionary('hi');

afterEach(async () => {
  cleanup();
  localStorage.clear();
  await resetOfflineForTests(); // each test starts with an empty device database and no running sync engine
});
