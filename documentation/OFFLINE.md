# Offline design (Phase 6)

A short note on how Virtual Lab works without internet, and the rules it follows when two devices disagree.
Written for the project report and the viva. File names are real; everything described here is implemented.

## 1. The idea in one paragraph

**Every change is written to the device first, then sent.** The student's work (observations, results, the practical record) goes into
IndexedDB together with an "outbox" item in one transaction. A background *sync engine* sends the outbox to the server whenever it can, retries
with exponential backoff, and is safe to repeat because every item has an id the server remembers. The screens read from the device copy,
so the app behaves the same with or without a connection. The service worker only makes the app itself (HTML, JavaScript, images) available offline.

```
 Workspace / RecordView                          Express + MongoDB
        |  save                                         ^
        v                                               | POST /api/sync  (batch, ordered, idempotent)
  offline/repository.js ---> IndexedDB (progress, records, outbox, catalogue)
        |  engine.changed()                             |
        v                                               |
  offline/syncEngine.js --------------------------------+   backoff 2s,4s,8s... max 5 min
        ^  online event / app start / "Sync now" / retry timer
```

## 2. What is stored where

| Where | What | Keyed by | Cleared |
|---|---|---|---|
| IndexedDB `progress` | the student's lab data per experiment + `version` of the server copy last seen | `userId\|experimentId` | logout (wipe) |
| IndexedDB `records` | practical record drafts (also ones made offline) | `userId\|recordId` (or `userId\|local_<clientId>`) | logout (wipe) |
| IndexedDB `outbox` | changes waiting to be sent | `opId` (every row has `userId`) | when confirmed; logout (wipe) |
| IndexedDB `catalogue` | subjects, experiment lists and details in each language, progress list | `userId\|kind\|params` | logout (wipe) |
| IndexedDB `meta` | last synced time, last catalogue prefetch | `userId\|name` | logout (wipe) |
| Cache Storage `vl-catalogue-v1` | the service worker's copy of catalogue GETs | URL | logout |
| Cache Storage (Workbox precache) | the app shell and all small chunks | URL (hashed) | replaced by each new version |
| Cache Storage `vl-lazy-chunks-v1` | 3D plant cell and PDF library, after first use | URL | version change |

Every IndexedDB store has `keyPath: "key"` and an index on `userId`, so one student's data can be removed without touching another's.
The schema is versioned (`DB_VERSION`, `MIGRATIONS` in `offline/db.js`): a new version = a new migration step, never an edit of an old one.
If a browser has no IndexedDB (or blocks it) the app falls back to memory and says so in a banner: it works, but nothing survives a reload.

## 3. The outbox

An item: `{ opId, userId, type, experimentId, payload, baseVersion, clientUpdatedAt, seq, attempts, nextAttemptAt, status, lastError }`.

* **Types:** `progress.save`, `progress.complete`, `record.upsert` (record created on the device), `record.update`.
* **`opId`** is a random id and the **idempotency key**: the server stores the outcome of every operation under it. If an answer is lost and the device
  sends the same item again, the server answers `duplicate` and applies nothing twice.
* **Order:** items of one experiment are sent in the order they were made (a failure holds back only that experiment). The server also stops
  processing the rest of an experiment's items in a batch after a temporary failure.
* **Coalescing:** a new change to the same experiment is merged into the *last waiting* item of the same kind, under a fresh `opId`, so editing for an
  hour offline leaves one item, not hundreds. An item that is being sent right now is never touched.
* **Status:** `pending` (waiting), `inflight` (being sent; reset to pending after a crash), `rejected` (the server refused it for good; kept so the student can see it, never retried).
* **Backoff:** 2 s, 4 s, 8 s ... capped at 5 minutes, with +-25 % jitter. Reconnecting, opening the app and "Sync now" skip the waiting time.

## 4. THE CONFLICT RULE

*Conflict = two devices (or a device and a teacher's action) changed the same thing while they could not see each other.*

Each device remembers `version`, the number of the server copy it last saw (it goes up by 1 whenever the content of a progress document or a record changes).
It sends that as `baseVersion` with every change.

1. **`baseVersion` equals the server's current version -> no conflict.** The device had the latest copy, so its data simply replaces the server's
   (including deletions).
2. **Otherwise the server copy changed in between (concurrent edit). The server merges - it never just overwrites:**

| Data | Rule |
|---|---|
| Observations (experiment) | **Union by label.** If both have the same label, the newer `recordedAt` wins. Nothing the student recorded is dropped. |
| Steps done | Union. |
| Time spent | The larger value. |
| Result text, calculations | **The newer edit wins** (`clientUpdatedAt`). |
| Practical record: title, date and each section (objective, equipment, observations, conclusion ...) | **Per part, the newer edit wins.** Parts that only one side changed are all kept. |
| Text generated on the device (a record made offline, not yet edited) | Only fills a part the server has **empty**; never overwrites. |
| Completion of an experiment | Never undone. Quiz score: the last one sent. |
| Record that is **submitted or reviewed** | **Never changed by sync.** The offline edits are refused (`RECORD_LOCKED`); the student's text stays on the device with a message. |

3. **The text that lost is never silently thrown away.** The server returns it in `conflicts`, and the device shows it in a yellow box
   ("changed on another device ... your own text is shown below so that you can copy anything you need") until the student dismisses it.
   (It is kept on the device that triggered the conflict, not on the other device.)
4. **Clock safety.** "Newer" uses the device clock. A device clock that is ahead of the server by more than 5 minutes is treated as "now", so a wrong
   clock on a school computer cannot beat every future edit.
5. **Replaying is harmless.** Applying the same operation twice leaves the same result (covered by tests).

Known limits of the rule (honest list): a deletion made on a stale device is not applied (the union brings the item back); "newer edit wins" trusts device
clocks within the 5-minute slack; a record is merged per part, so two different edits inside the *same* text box are not merged line by line (the newer whole
box wins and the other is shown as a conflict copy).

## 5. What needs a connection (decided)

| Works offline | Needs internet |
|---|---|
| Open an experiment that was opened before (all 9 are saved after sign-in) | Log in, register, change password |
| Run the simulation, record observations, finish the experiment | **Submitting a practical record** (it must be the latest copy, and it locks the record) |
| Create and edit the practical record, with autosave | Refreshing a record from the experiment (the buttons are disabled offline) |
| AI tutor: saved hints (already built in Phase 5) | Dashboards, assignments, teacher feedback, notifications |
| Switch language (Kannada/Hindi files are saved by the app) | Opening an experiment for the very first time, never visited and not yet saved |

Submitting first makes sure the server holds the student's latest changes: it sends the queue, checks nothing is left, then calls `POST /records/:id/submit`
with the `baseVersion`. If it cannot, nothing is submitted and the student is told why.

## 6. Security and privacy (shared school computers)

* All local data is keyed by user id; opening the app as another student shows nothing of the previous one.
* **Logout deletes that student's local data** (IndexedDB rows and the catalogue cache). If changes were never sent, a dialog warns first:
  *Stay and send them* / *Log out and delete them*. Text typed a moment ago is saved before the count is taken, and after the wipe a late autosave is refused so
  nothing reappears.
* **An expired login (JWT) does not delete anything.** The `/sync` request is exempt from the automatic "logged out on 401" rule: the engine pauses, the queue stays,
  and a banner says *Sign in again*. If the whole session expired, the same student logging in again continues. A different student logging in does not see it.
* The service worker caches **only** `GET /api/subjects` and `GET /api/experiments...` (public course content). `/api/auth`, `/api/ai`, `/api/progress`,
  `/api/records`, `/api/sync`, `/api/users`, `/api/teacher` and every other route always go to the network. Any page address outside `/api` opens the app shell.
* Storage full (`QuotaExceededError`) is reported as "Not saved: the storage on this device is full" and the previous data is untouched.
* The JWT itself is still kept in `localStorage` as before (Phase 2). That is a known trade-off of this design.

## 7. Updates and install

* A new version is downloaded in the background and waits. A prompt says *A new version is ready*; the page reloads **only** when the student presses
  *Update now*, and only after screens with typed text have saved it (if a form has an error it says so instead of reloading).
* The install card appears only from the second visit, never when already installed, and after *Not now* stays quiet for 30 days.

## 8. Limitations of this phase

* The service worker, installation and the update prompt need a **production build** (`npm run build` + `npm run preview`) and a browser; they are checked
  with the manual checklist in the README, not by automatic tests.
* Two tabs of the same student editing the same experiment at once is not specially handled (last write to the device wins locally; the server rule still applies on sync).
* iOS Safari has no install prompt; use *Share -> Add to Home Screen*.
