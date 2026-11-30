# Virtual Lab for Learning Science

RNS Institute of Technology - Community Project (1BCP308), Dept. of CSE (AI&ML), Semester 3.
An offline-first virtual science laboratory for rural high-school students: Physics, Chemistry and Biology
simulations, English/Kannada/Hindi, AI assistance, automated practical records and a teacher dashboard.

## Project status

| Phase | Scope | Status |
|---|---|---|
| 1 | Project setup (React + Vite, Express, MongoDB) | Done |
| 2 | Authentication, role-based access, schemas, seed data, API tests | Done |
| 3 | Dashboards, subject/experiment pages, assignments, student monitoring, profile, notifications | Done |
| 4 | Nine simulations, the simulation workspace, saving observations, completion | Done |
| 5 | AI tutor, English/Kannada/Hindi UI, voice, practical records and PDF | Done |
| 6 | Offline-first: PWA, service worker, IndexedDB, outbox, sync, conflict handling | Done (needs your test run, see "Phase 6") |
| 7 | Integration, testing, optimisation | |

**What works now (Phases 1-3):**

*Students* - dashboard (available / completed / pending / learning progress, recently accessed, subject-wise progress, recommended
experiments, online/offline indicator), subject selection, experiment library (search, subject and difficulty filters, pagination),
experiment details (objective, introduction, equipment, procedure, explanation, "Science around you" rural context, questions, content
language switcher English / Kannada / Hindi), **Start / Continue experiment** (records progress and activity), assignments (to do /
submitted / reviewed, submit for review, see teacher feedback), notifications, profile and password change.

*Teachers* - dashboard (students, experiments, assigned, completed, pending submissions, awaiting review, student-wise and subject-wise
progress, pending reviews, recent student activity), **assign experiments** to one or many students (filter by class/section, due date,
instructions), edit / delete / **review** assignments (feedback and marks), student list with progress, per-student detail page
(assignments, experiment progress, observations, activity), experiment browsing with a one-click "Assign this experiment".

*Simulation workspace (Phase 4)* - every experiment opens a virtual lab at `/experiments/<name>/lab` with the simulation, a checklist of
instructions, an observation table (recorded from the simulation or typed by the student), live calculations, an editable conclusion, the
scientific explanation, a short quiz and a **Mark experiment complete** button (needs at least 3 observations). Work is **autosaved** and
restored when the student returns. Teachers can open any lab in **preview mode** (nothing is saved).

| Subject | Simulation | What the student does |
|---|---|---|
| Physics | Ohm's Law | Change voltage and resistance, open/close the switch, read the ammeter and voltmeter, build a V-I graph |
| Physics | Simple Pendulum | Choose length, angle and planet (Earth / Moon / Jupiter), time 20 oscillations, plot T² against L and find g |
| Physics | Laws of Reflection | Drag the light source, measure the angles with a protractor; second tab shows the virtual image in a mirror |
| Chemistry | Acid-Base Indicators | Six indicators (including turmeric and China rose) on seven samples; combine indicators to decide acid / neutral / base |
| Chemistry | pH Scale | Match the universal-indicator colour, check the estimate, see [H+] and the pH scale |
| Chemistry | Separation of Mixtures | Pick one of 7 methods for 6 mixtures (incl. winnowing); wrong choices explain why they fail |
| Biology | Plant Cell | Click or tab to any part, "Quiz me", compare with an animal cell, optional **3D model** you can rotate |
| Biology | Digestive System | Follow rice, dal or milk through six stages and see each nutrient's state |
| Biology | Photosynthesis | Count Hydrilla bubbles at different lamp distances (with/without CO2); starch test on a sunlit and a dark leaf |

**Offline (Phase 6):** the lab, observations, completion and practical records now work without internet and sync automatically - see "Phase 6" below and `documentation/OFFLINE.md`.

## Folder structure

```
virtual-lab/
├── backend/            Express + Mongoose REST API
│   ├── config/         env + database connection
│   ├── controllers/    request handlers
│   ├── middleware/     auth (JWT), role check, validation, errors
│   ├── models/         9 Mongoose schemas (+ plugins/versioned.js)
│   ├── routes/ validators/ utils/ services/
│   ├── seed/           seed script + data
│   ├── tests/          Jest + Supertest (175 earlier tests + 30 new in sync.test.js / syncMerge.test.js)
│   ├── app.js          Express app (exported for tests)
│   └── server.js       starts the server
├── frontend/           React 18 + Vite + Tailwind
│   └── src/
│       ├── pages/ components/ layouts/ context/ hooks/ services/
│       ├── simulations/            registry.js + physics/ chemistry/ biology/ (one .jsx + one .logic.js per experiment) + shared/
│       ├── translations/           en.js (generated) + kn.js + hi.js
│       ├── offline/                hints.js (tutor) + Phase 6: db.js (IndexedDB), outbox.js, syncEngine.js, repository.js, runtime.js ...
│       ├── pwa/                    service worker registration + update handling
│       └── __tests__/offline/      IndexedDB, outbox, sync engine and offline-flow tests
├── documentation/API.md            all endpoints (incl. POST /api/sync)
├── documentation/OFFLINE.md        offline design note + the conflict rule
├── .env.example                    backend settings (copy to backend\.env)
├── backend/.env.example            the same file, next to where it is used
├── frontend/.env.example           optional frontend settings
└── README.md
```

## Running on Windows

### 1. Install the tools (one time)

1. **Node.js 20 or 22 LTS** - https://nodejs.org (choose the LTS installer). Check: open *Command Prompt* and run `node -v` and `npm -v`.
2. **MongoDB** - pick ONE:
   - **A. Local:** install *MongoDB Community Server* from https://www.mongodb.com/try/download/community. In the installer keep
     "Install MongoDB as a Service" ticked. It then runs automatically on `127.0.0.1:27017`. (Optional: *MongoDB Compass* to browse data.)
   - **B. Cloud (no install):** create a free cluster at https://www.mongodb.com/atlas, add a database user, allow your IP under
     *Network Access*, and copy the connection string into `MONGODB_URI` (see step 3).
3. **VS Code** and **Git** are optional but recommended. **Postman** helps for testing the API.

### 2. Install dependencies

Open a terminal in the `virtual-lab` folder:

```bat
cd backend
npm install
cd ..\frontend
npm install
cd ..
```

(or `npm run install:all` from the root folder)

### 3. Configure environment variables

```bat
copy .env.example backend\.env
```

Open `backend\.env` and set at least:

- `JWT_SECRET` - any random text of 32+ characters (command in the file shows how to generate one)
- `MONGODB_URI` - leave as is for local MongoDB, or paste your Atlas string
- `TEACHER_INVITE_CODE` - the code teachers type when registering (default `RNSIT-TEACHER-2026`)

**Environment variables (all of them)**

| Variable | File | Needed? | Meaning |
|---|---|---|---|
| `MONGODB_URI` | backend\.env | yes | `mongodb://127.0.0.1:27017/virtual-lab` for local MongoDB, or your Atlas `mongodb+srv://...` string |
| `JWT_SECRET` | backend\.env | **yes** | random text, 32+ characters (the server refuses to start without it) |
| `JWT_EXPIRES_IN` | backend\.env | no (`7d`) | how long a login lasts. An expired login never deletes offline work (see OFFLINE.md) |
| `PORT` | backend\.env | no (`5000`) | backend port |
| `TEACHER_INVITE_CODE` | backend\.env | no | code teachers type to register; empty = teacher sign-up disabled |
| `CLIENT_ORIGIN` | backend\.env | no | browser origins allowed by CORS (only needed without the Vite proxy) |
| `GEMINI_API_KEY` | backend\.env | no | Google Gemini key: switches the real AI tutor on; empty = saved hints only |
| `AI_MODEL` | backend\.env | no (`gemini-3.6-flash`) | which Gemini model answers; see https://ai.google.dev/gemini-api/docs/models |
| `AI_*`, `AUTH_RATE_LIMIT_MAX`, `BCRYPT_ROUNDS` | backend\.env | no | tuning, defaults are fine (see the comments in the file) |
| `TEST_MONGODB_URI` | shell | no | use an existing MongoDB for `npm test` instead of the in-memory one |
| `VITE_API_PROXY` | frontend\.env | no | where the Vite dev server / preview forwards `/api` (default `http://127.0.0.1:5000`) |
| `VITE_API_URL` | frontend\.env | no | only when the API is on a different address than the web pages |

PowerShell: `Copy-Item .env.example backend\.env` (and optionally `Copy-Item frontend\.env.example frontend\.env`).

**MongoDB in one minute.** Local: install *MongoDB Community Server* with "Install as a Service"; the default `MONGODB_URI` then works with no changes
(check with `Get-Service MongoDB` in PowerShell: it should say *Running*). Atlas: create a free cluster, a database user, add your IP in *Network Access*,
and paste the connection string as `MONGODB_URI`. The database `virtual-lab` and all collections (including the new `syncops`) are created automatically.
**Upgrading from Phase 5:** existing data keeps working: the new `version` fields default to 0 and are filled in by the first change. No migration step is needed.

### 4. Load the sample data

```bat
cd backend
npm run seed
```

Use `npm run seed:reset` to wipe the database first. Running `npm run seed` again is safe (it does not duplicate data).

### 5. Start the app (two terminals)

**Terminal 1 - backend**
```bat
cd backend
npm run dev
```
You should see `[db] connected ...` and `Virtual Lab API running on http://localhost:5000/api`.
Check http://localhost:5000/api/health in the browser.

**Terminal 2 - frontend**
```bat
cd frontend
npm run dev
```
Open **http://localhost:5173**.

### Demo accounts (created by the seed)

| Role | Email | Password |
|---|---|---|
| Teacher | teacher1@example.com | Teacher@123 |
| Teacher | teacher2@example.com | Teacher@123 |
| Student | student1@example.com ... student8@example.com | Student@123 |

On the login page (development mode) the "Demo student / Demo teacher" buttons fill these in for you.
These passwords are for local development only.

## Running the tests

```bat
cd backend
npm test
```
Starts an **in-memory MongoDB** (`mongodb-memory-server`); nothing in your real database is touched. The **first run downloads a MongoDB
binary (about 100-200 MB) and needs internet**; later runs use the cached copy. To use an already-running MongoDB instead, set
`TEST_MONGODB_URI=mongodb://127.0.0.1:27017` (PowerShell: `$env:TEST_MONGODB_URI="mongodb://127.0.0.1:27017"`).
Phase 6 adds `tests/syncMerge.test.js` (the merge rules, no database) and `tests/sync.test.js` (the `/api/sync` endpoint: idempotent replay, order,
version conflicts, locked records, other students' data, validation, `baseVersion` on submit).

```bat
cd frontend
npm test
```
Runs Vitest + Testing Library; no database needed. Besides the Phase 3-5 tests (science, every simulation's UI, the workspace, a contract test against the
backend validation rules) Phase 6 adds `src/__tests__/offline/` (IndexedDB + migrations with `fake-indexeddb`, the outbox, the sync engine: queue, backoff, idempotency,
ordering, expired login, offline, rejected items; the offline flows: work offline -> reload -> reconnect -> sent once), `offlineUi.test.jsx` (connection badge in all states and
in Kannada/Hindi, update and install prompts), `offlineLogout.test.jsx`, `i18nLazy.test.js` and `pwaConfig.test.js`.
`npm run i18n:check` verifies that `en.js` is up to date.

**About the test numbers (real run on Windows, then fixes).** Earlier phases: 175 backend and 195 frontend tests. Phase 6 added about 30 backend and 93 frontend tests.
On the developer's own Windows machine the **backend suite passed** and the **frontend suite ran 288 tests: 283 passed and 5 failed**. The 5 failures were diagnosed and fixed:

| Failing test | Cause | Fix |
|---|---|---|
| `db.test.js` "batch ... all or nothing" | **Real bug.** An invalid write threw after earlier writes were queued, and IndexedDB would still commit them. | `offline/db.js` now aborts the whole transaction on any problem (and `memoryStore.js` checks all writes before applying any). |
| `db.test.js` "a missing migration fails loudly" | **Real weakness.** The helpful message was hidden by IndexedDB's generic "request was aborted" error. | `openDatabase()` checks the whole migration chain before opening. |
| `offlineLogout.test.jsx` "expired login" | Test set-up: it rendered `AppShell` without `ProtectedRoute`, which the real app always uses. | The test now uses the same route guard as `App.jsx` (and also asserts the login page appears). |
| `offlineUi.test.jsx` "Not now stays quiet" | Test set-up: an earlier prompt instance was left mounted. | The test unmounts it. |
| `workspace.test.jsx` "opens the lab ..." | Timing: the first test also downloads the lazy simulation chunk (1.16 s against the 1 s default wait) on a slow disk. | `setupTests.js` makes the Testing Library waits 4 s. It checks the same things. |

After these fixes the frontend suite should report **288 passed**; please re-run `npm test` in `frontend` to confirm (the fixes were checked in the build environment only for the parts that run without a browser or IndexedDB). The `act(...)` warnings printed by `assistant.test.jsx` and one workspace test are harmless warnings, not failures.

## Testing the API by hand (Postman)

1. `POST http://localhost:5000/api/auth/login` with JSON `{"email":"teacher1@example.com","password":"Teacher@123"}` - copy the `token`.
2. Add header `Authorization: Bearer <token>` and call `GET /api/users/students` (works).
3. Log in as `student1@example.com` and call the same URL - you get **403**. That is the role check.

Full endpoint list: `documentation/API.md`.

## Phase 5: AI tutor, languages, voice and practical records

**AI tutor ("Vidya").** Open *AI tutor* in the menu, or the *Ask the AI tutor* panel inside any experiment (it can see your readings).
Buttons: *Give me a hint*, *Explain my results*, *Explain the main idea*, *Quiz me*; or type or speak a question.
The tutor uses **Google Gemini**. To switch the real AI on, create a free key at https://aistudio.google.com/apikey, put it in `backend\.env` and restart the backend:

```
GEMINI_API_KEY=your-key-here
```

The key stays on the server; the browser never sees it. Each person is limited to 20 questions per 10 minutes (`AI_RATE_LIMIT_MAX`).
**Without a key, offline, or when the service is busy, the tutor answers from 27 saved hints** (3 per experiment, in all three languages)
and says so with a "Saved hint" label, so it is never a dead end. The AI path was tested against a mock of the Gemini API, not the real service.

**Languages.** The globe selector (top bar, landing, login, register) switches the whole app between English, ಕನ್ನಡ and हिन्दी and is saved
on your account. Experiment text (equipment, steps, explanation, questions, village example) is translated for all 9 experiments.
English text lives in the code as `t('key', 'English text')`; run `npm run i18n:extract` after changing it, and add the same key to
`src/translations/kn.js` and `hi.js` (a test fails if a key or `{placeholder}` is missing). **Please have a Kannada and a Hindi teacher
proof-read the translations before classroom use.**

**Voice.** *Listen* buttons read text aloud (Web Speech API); the microphone button dictates a question. Needs Chrome or Edge. A Kannada or
Hindi *voice* must be installed on the device (Windows: Settings > Time & language > Speech > Add voices), and in Chrome voice input sends
audio to an online service, so it needs internet. The app explains each of these cases on screen instead of failing silently.

**Practical records.** After you finish an experiment, *Create practical record* builds a record from the experiment text and your lab data.
Edit it, write your own conclusion, then submit: that also hands in the assignment (a direct "submit" without a record is no longer possible).
English records download as a PDF; **Kannada and Hindi records use Print > Save as PDF** because the PDF library cannot draw those scripts.
Teachers read submitted records and review them from the record page.

**Known limits:** text inside the simulations and the quiz questions stay English; teacher screens stay English; the tutor was not tested
against the live AI service; no browser was available while building, so layout, voices and the microphone are untested on real devices.

## Phase 6: offline-first (PWA, IndexedDB, sync)

**What a student can do with no internet:** open an experiment (all 9 are saved on the device after sign-in; others the first time they are opened online),
run the simulation, record observations, finish the experiment, create and edit the practical record, switch language, and use the tutor's saved hints.
**What needs internet:** logging in, *submitting* a practical record, dashboards/assignments/feedback, refreshing a record from the experiment, opening a never-seen experiment.
Everything done offline is saved **on the device first** and sent automatically when the connection returns. The badge in the top bar shows
*Online / Offline / Syncing... / N changes waiting / Sync problem / Sign in to sync*; press it for details, a **Sync now** button and a plain-language list of what works offline.
Full design and the conflict rule: `documentation/OFFLINE.md`.

### Test offline mode on Windows (PowerShell, step by step)

The service worker only exists in a **production build**, so use `build` + `preview` (not `npm run dev`). Use **Chrome or Edge**.

```powershell
# Terminal 1 - backend (MongoDB must be running; run "npm run seed" once before)
cd virtual-lab\backend
npm install
npm run dev

# Terminal 2 - frontend, production build
cd virtual-lab\frontend
npm install            # installs the new packages: idb, vite-plugin-pwa, fake-indexeddb
npm run build          # must finish without errors; it creates dist\sw.js and dist\manifest.webmanifest
npm run preview        # serves http://localhost:4173 and forwards /api to the backend
```

1. Open **http://localhost:4173**, log in as `student1@example.com` / `Student@123`. Stay online for about 10 seconds (the app saves the catalogue in the background).
2. Open *Ohm's Law -> Start experiment*, and open one more experiment.
3. Press **F12 -> Network tab -> change "No throttling" to "Offline"**. The badge turns amber and says **Offline**.
4. Record 3 readings, press **Mark experiment complete** (message: *saved on this device, will be sent...*), then **Create practical record**, write a conclusion, press **Save changes**.
   The badge shows **Offline - N waiting**. **Submit to my teacher** is greyed out with an explanation.
5. **Reload the page (F5) while still offline.** The app opens; your readings, the completed state and the record are all still there.
6. Set the Network dropdown back to **No throttling**. Within a few seconds the badge goes *Syncing...* then **Online**. Log in as `teacher1@example.com` (another browser window)
   -> Students -> your student: the observations are there, exactly once.
7. Back as the student: open the record and press **Submit to my teacher** (needs internet, works now).

### Install the app (PWA)
Chrome/Edge: open the preview address, then use the **install icon** at the right of the address bar (or the menu -> *Install Virtual Lab*). The app also offers a small
install card from the second visit (once; *Not now* keeps it quiet for 30 days). Android Chrome: menu -> *Add to Home screen / Install app*. iPhone/iPad (Safari has no install prompt):
Share -> *Add to Home Screen*. `localhost` counts as secure; on a school server the site must use **https** for the service worker and installation to work.

### Manual Chrome checklist (things automatic tests cannot see)
Tick these on the preview build (F12 -> **Application** tab):

- [ ] **Application -> Manifest**: name "Virtual Lab for Learning Science", 3 icons shown, no errors; "Installability" has no warnings.
- [ ] **Application -> Service Workers**: `sw.js` is *activated and running*, scope `/`.
- [ ] **Cache Storage**: a `workbox-precache-...` cache (the app files) and, after browsing, `vl-catalogue-v1`.
- [ ] **IndexedDB -> virtual-lab-offline**: stores `progress`, `records`, `outbox`, `catalogue`, `meta`; the `outbox` shows rows while offline and is **empty** after sync.
- [ ] Offline + reload (step 5 above): the app shell loads, no browser "no internet" dinosaur page.
- [ ] Offline, open a never-visited address such as `/experiments/not-real`: the app opens and shows its own page, not a browser error.
- [ ] **Network -> Offline, then Application -> Service Workers shows nothing breaks**; the simulations (including the 3D plant cell only if it was opened once online) open.
- [ ] **Update prompt**: change any text in the source, `npm run build` again (keep `preview` running or restart it), reload the open tab: a card says *A new version of Virtual Lab is ready*.
  The page must **not** reload by itself; press *Update now*. Then check that typed-but-unsaved text in the lab/record was kept.
- [ ] **Two devices / tabs**: in two browsers log in as the same student, go offline in one, edit the record's conclusion in both, reconnect: the newer text is kept and a yellow box shows the other text.
- [ ] **Logout warning**: go offline, record a reading, press *Log out*: a dialog warns about unsent changes. After *Log out and delete them*, log in as another student: no trace of the first one's work.
- [ ] **Expired login**: in the browser console run `localStorage.setItem('vl_token','bad')`, work offline, reconnect: *Sign in again* banner, work not lost.
- [ ] Kannada and Hindi: switch language, turn on Offline, reload: the labels are still in that language (the dictionary files are in the offline cache).
- [ ] Layout of the badge panel, banners and prompts on a phone-sized window (F12 -> device toolbar).

### What Phase 6 changed in earlier code (so nothing surprises you)
- `Workspace.jsx` and `Records.jsx` / `RecordView.jsx` now read and save through `offline/repository.js` (device first, then the server). Their screens look the same plus a few new notes.
- `PUT /api/progress`, `POST /api/progress/.../complete` and the records endpoints still work as before; progress completion logic moved into a shared function (`completeFor`) used by both endpoints. `submit` accepts an optional `baseVersion`.
- `services/api.js`: a 401 on the sync request no longer logs the student out; other 401s behave as before. `labService` catalogue reads fall back to the device copy when offline.
- `AppShell.jsx`: *Log out* now asks first when changes were never sent, and deletes the student's local data.
- `translations/index.js` + `I18nContext.jsx`: Kannada and Hindi load only when chosen (English is the fallback while loading). `setupTests.js` preloads them.
- **Seven existing frontend tests were rewritten on purpose** because the behaviour they asserted changed: in `workspace.test.jsx` the autosave / finish / quiz tests now watch what is *sent through the sync endpoint* instead of `labService.saveProgress`, "a failed save can be retried" became "device storage full can be retried", and "cannot load saved work" now uses a real server error (a network error no longer blocks work, that is the point of Phase 6); in `phase5.test.jsx` the record edit/submit test now expects only changed sections and `submitRecord(id, { baseVersion })`.

## Trying the Phase 4 features

1. Log in as **student1@example.com**, open **Experiments -> Ohm's Law -> Start experiment**.
2. Change the voltage and resistance, press **Record reading** three times with different voltages. The table, the V-I graph, the
   calculation ("R = V ÷ I") and a suggested conclusion appear. Refresh the page: your work is still there.
3. Answer the quiz, press **Mark experiment complete**. The dashboard's learning progress goes up.
4. Log in as **teacher1@example.com -> Students -> Ananya R**: the observations, result and quiz score are visible.
5. Try the other eight labs, e.g. the pendulum on the Moon, a wrong separation method, or the plant cell's **3D model** tab.

## Trying the Phase 3 features

1. Log in as **teacher1@example.com**. The dashboard shows live counts. Open **Assignments -> New assignment**, pick *Simple Pendulum*,
   tick a few students, choose a due date and assign. Then open **Students** and click a student.
2. Log in as one of those students (**student1@example.com ...**). The bell shows the new notification; the dashboard lists the assignment.
   Open the experiment, press **Start experiment**, then go to **Assignments -> Submit for review**.
3. Back as the teacher, the submission appears under *Waiting for your review*: click **Review**, write feedback and marks.
4. As the student again, the **Reviewed** tab shows the feedback and marks.

## Design decisions worth knowing (useful for your viva)

- **Each simulation = a pure `.logic.js` file + a `.jsx` view.** The science is plain functions that are unit-tested; the view only draws it. Adding an experiment means writing those two files and registering them in `simulations/registry.js`.
- **Simulations are code-split.** A device downloads only the lab it opens (each is 2-4 KB gzipped). Three.js (about 123 KB gzipped) loads only when the 3D plant cell is opened, and the 3D view renders only when the view changes, to stay light on low-end computers.
- **Autosave cannot destroy work.** What was just loaded is never re-saved; if saved work cannot be loaded, saving is switched off for that session; the server only accepts completion through `/complete` and only with enough observations.
- **Teachers see all students.** Any teacher can list every student and view their progress (a school-wide model). Assignments and review are private to the teacher who created them.
- **Dashboard figures are computed on the server** (`/api/dashboard/...`), not in the browser, so they stay correct as data grows and are covered by tests.
- **Recommendations are rule-based and explainable:** experiments assigned to you first, then easier ones in your least-completed subjects.

- **Teacher sign-up needs an invite code.** If anyone could register as a teacher they could read every student's data. The code lives in `.env`.
- **`bcryptjs` instead of `bcrypt`.** Same bcrypt algorithm and hash format, but pure JavaScript, so `npm install` never needs C++ build tools on Windows.
- **The role is read from the database on every request**, not trusted from the token; a disabled account is locked out immediately.
- **Offline sync (Phase 6) cannot create duplicates or lose edits.** Every queued change has an id the server remembers (`SyncOp`), items of one experiment are applied in order, and conflicts follow one written rule (`documentation/OFFLINE.md`): same version = replace, otherwise merge (observations union, newer edit wins per field, losing text handed back to the student), submitted records are never changed.
- **Submitting a record needs a connection by design.** It locks the record and hands in the assignment, so the server must hold the student's latest copy; drafts, observations and completion sync by themselves.
- **Logout deletes the student's local data** (shared school computers), after a warning if some of it was never sent; an expired login keeps it.
- **Kannada/Hindi content falls back to English field by field.** Seed data has Kannada/Hindi titles, objectives and introductions; full translation of steps and explanations happens in Phase 5. **Please have a Kannada/Hindi-speaking teacher proof-read all translated text.**
- **Search uses regular expressions, not a MongoDB text index**, because the catalogue is small and it handles Kannada/Hindi text correctly.

## Troubleshooting

| Problem | Fix |
|---|---|
| `ECONNREFUSED ::1:27017` | Use `127.0.0.1`, not `localhost`, in `MONGODB_URI`. |
| `Could not connect to MongoDB` | Start the service: Win+R -> `services.msc` -> *MongoDB Server* -> Start. Or use Atlas. |
| `'npm' is not recognized` | Reinstall Node.js and reopen the terminal. |
| Port 5000 or 5173 already in use | Change `PORT` in `backend\.env`; for the frontend run `npm run dev -- --port 5174`. If you change the backend port also set `VITE_API_PROXY=http://127.0.0.1:<port>`. |
| Login page says "Cannot reach the server" | The backend is not running (Terminal 1). |
| Teacher registration says "disabled" | `TEACHER_INVITE_CODE` is empty in `backend\.env`. |
| Atlas connection times out | Add your IP address in Atlas -> Network Access. |
| No offline support / no install button in `npm run dev` | By design: the service worker is only built by `npm run build`. Use `npm run build` then `npm run preview` (http://localhost:4173). |
| `npm run build` fails with "Cannot find module 'vite-plugin-pwa'" or `idb` | Run `npm install` again in `frontend` (new packages were added in Phase 6). |
| Old version keeps showing after a rebuild | Chrome F12 -> Application -> Service Workers -> *Unregister* (or tick *Update on reload*), then Application -> Storage -> *Clear site data*. |
| Badge says "Sign in to sync" | The login expired. Press *Sign in again* in the yellow banner; your queued work is kept and sent after you log in as the same student. |
| AI tutor always answers with "Saved hint" | The key is not being read: check `GEMINI_API_KEY=` has no spaces or quotes, the file is `backend\.env` (not `.env.txt`), and you restarted the backend. If the key is set but answers still fall back, the model name may be retired or the free quota used up: check `AI_MODEL` against https://ai.google.dev/gemini-api/docs/models and wait a minute. |
| Badge stays on "Sync problem" | Is the backend running? Press the badge -> *Try again*. The message under it names the cause. |
| "This browser does not allow offline storage" banner | Private/incognito mode or blocked site data: use a normal window. The app still works but keeps work only while the page is open. |
| "The storage on this device is full" | Free disk space or clear old site data; earlier saved work is not touched. |
| Records page says "Submitting needs an internet connection" | Intended. Connect and try again; the record is kept on the device. |
| Backend tests fail on the first run without internet | `mongodb-memory-server` must download MongoDB once; connect once, or set `TEST_MONGODB_URI`. |
