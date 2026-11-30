# Phase 6 - what was actually tested during the build, and what was not

The build environment had **no network**: `npm install` failed (`ENOTFOUND registry.npmjs.org`), so Jest, Vitest, `idb`, `fake-indexeddb`,
`vite-plugin-pwa`, `mongodb-memory-server`, a MongoDB server and a browser were all unavailable. Nothing below was run with the project's real test runners.

## Executed (with a small throw-away harness that mimics `describe/test/expect`, not shipped)
| Suite | Tests | Result |
|---|---|---|
| backend `tests/syncMerge.test.js` (pure merge rules) | 16 | 16 passed |
| frontend `__tests__/offline/engine.test.js` (outbox, backoff, idempotency, order, 401, offline, rejected, result handling) | 30 | 30 passed |
| frontend `__tests__/offline/repository.test.js` (offline-first flows, **acceptance scenario**, records, logout wipe) | 19 | 19 passed |
| frontend `__tests__/offline/dbFallback.test.js` (no IndexedDB) | 3 | 3 passed |
| frontend `__tests__/i18nLazy.test.js` | 3 | 3 passed |
| frontend `__tests__/pwaConfig.test.js` | 5 | 5 passed |
| **Total executed** | **76** | **76 passed** |

Also executed: `npm run i18n:check` (460 keys, en/kn/hi parity, placeholders match), a TypeScript-compiler syntax pass over all 124 frontend files and a
`node --check` over all backend files (0 errors), and a static undefined-name check (0 findings in source files).
Two real bugs were found and fixed by running these (error message cleared too early; offline-created record left its old key behind); a third (late autosave
re-creating data after logout) was found by code review and then covered by tests.

## Written but NOT executed (please run on Windows)
* Backend: `tests/sync.test.js` (14 tests, needs MongoDB) and the existing 175 tests (not re-run after the small refactor of `progressController` and the version hook).
* Frontend: `offline/db.test.js` (9, needs `fake-indexeddb`), `offlineUi.test.jsx` (16), `offlineLogout.test.jsx` (5), the 7 rewritten existing tests in
  `workspace.test.jsx` / `phase5.test.jsx`, and the remaining existing tests (195 earlier) which may be affected by the lazy dictionaries, the new `setupTests.js`, or the Workspace/RecordView changes.
* `npm run build` (the service worker is generated here), and every browser behaviour: service-worker registration, offline reload, install, update prompt, real IndexedDB, layout.
  Use the checklist in the README.

Commands: `cd backend; npm install; npm test` and `cd frontend; npm install; npm test; npm run i18n:check; npm run build`.

## Update: real run on the developer's Windows machine
* Backend: all tests passed.
* Frontend: 288 tests, 283 passed, 5 failed (2 real defects in `offline/db.js`, 2 test set-up problems, 1 timing problem). All five were fixed afterwards; see README "About the test numbers".
  In the build environment the fixes were re-checked with the harness for the memory store (4/4) plus engine (30/30), repository (19/19), i18nLazy (3/3), pwaConfig (5/5);
  the two IndexedDB fixes and the UI test fixes need `npm test` on Windows to confirm.
* `npm audit` reported 13 vulnerabilities (9 moderate, 1 high, 3 critical) after `npm install`; to be reviewed in Phase 7 clean-up (do not run `npm audit fix --force` blindly: it can upgrade Vite/Vitest across major versions).
