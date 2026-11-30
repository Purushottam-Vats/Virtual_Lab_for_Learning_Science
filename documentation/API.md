# API Reference (Phases 2-6)

Base URL: `http://localhost:5000/api` (in development the frontend reaches it through the Vite proxy at `/api`).

All responses are JSON. Success: `{ "success": true, ... }`. Failure: `{ "success": false, "message": "...", "details": [{ "field", "message" }] }`.
Protected routes need the header `Authorization: Bearer <token>`.

| Status | Meaning |
|---|---|
| 400 | Validation failed / malformed request |
| 401 | Missing, invalid or expired token; wrong login |
| 403 | Authenticated but the role is not allowed |
| 404 | Not found (also returned when a record belongs to someone else) |
| 409 | Conflict (duplicate email, invalid status change, already assigned) |

## Auth

| Method | Path | Access | Body / notes |
|---|---|---|---|
| POST | `/auth/register` | public | `name, email, password, role (student\|teacher), school?, grade?, section?, preferredLanguage? (en\|kn\|hi), inviteCode?` - teachers need `inviteCode` equal to `TEACHER_INVITE_CODE`. Returns `{ token, user }` (201). |
| POST | `/auth/login` | public | `email, password` -> `{ token, user }` |
| GET | `/auth/me` | any user | current user |
| PATCH | `/auth/me` | any user | any of `name, school, grade, section, preferredLanguage` |
| POST | `/auth/change-password` | any user | `currentPassword, newPassword` |

Password rule: 8-72 characters, at least one letter and one number.

## Catalogue (any logged-in user)

| Method | Path | Query | Notes |
|---|---|---|---|
| GET | `/subjects` | `lang` | 3 subjects with `experimentCount` |
| GET | `/experiments` | `subject` (key or id), `difficulty`, `q`, `lang`, `page`, `limit` | summaries + pagination |
| GET | `/experiments/:idOrSlug` | `lang` | full content (steps, equipment, explanation, rural context) + `quiz` + `minObservations`. Missing Kannada/Hindi fields fall back to English. |

## Users

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/users/students` | **teacher** | `grade, section, q, page, limit` |

## Assignments

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/assignments` | any | Students: only their own. Teachers: only ones they created. Filters: `status, experiment, student (teacher only), lang, page, limit` |
| GET | `/assignments/:id` | owner | 404 for anyone else |
| POST | `/assignments` | **teacher** | `studentIds[], experimentId, dueDate (future), instructions?` - one assignment per student; duplicates are skipped and listed in `skipped`. Creates notifications. |
| PATCH | `/assignments/:id` | **teacher (owner)** | `dueDate?, instructions?` |
| POST | `/assignments/:id/review` | **teacher (owner)** | `feedback, marks? (0-100)`; only when status is `submitted` |
| DELETE | `/assignments/:id` | **teacher (owner)** | only while `assigned` / `in_progress` |
| PATCH | `/assignments/:id/status` | **student (owner)** | `status: in_progress` only. `submitted` returns **409**: an assignment is handed in by submitting its practical record. |

Status flow: `assigned -> in_progress -> submitted -> reviewed`. `submitted` happens only through `POST /records/:id/submit`; `reviewed` only through the teacher review endpoint, which also copies the feedback and marks onto the record.

## Dashboards

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/dashboard/student` | **student** | `lang`. `stats` (totalExperiments, completed, inProgress, pendingAssignments, overdueAssignments, learningProgress %, unreadNotifications), `subjectProgress[]`, `recent[]` (last accessed), `upcoming[]` (pending assignments), `recommended[]` (with `reason`: assigned / beginner / next) |
| GET | `/dashboard/teacher` | **teacher** | `lang`. `stats` (totalStudents, totalExperiments, assigned, completed, pendingSubmissions, awaitingReview, reviewed, overdue), `studentProgress[]`, `subjectProgress[]`, `pendingReviews[]`, `recentActivities[]`. Assignment figures cover only the calling teacher's own assignments. |

## Progress (student)

| Method | Path | Notes |
|---|---|---|
| GET | `/progress` | the student's own progress on opened experiments (`lang`) |
| GET | `/progress/:experimentId` | the student's saved work for one experiment, or `{ progress: null }` |
| PUT | `/progress/:experimentId` | **Autosave** (last write wins). Body (all optional): `observations[] {label, value, unit, data?, recordedAt?}` (max 60), `calculations[] {label, expression, value}` (max 20), `result` (max 2000), `parameters {stepsDone[]}`, `timeSpentSeconds`. `data` is a flat object of up to 12 numbers/short strings/booleans. Starts the experiment if needed. Can never change status, score or completion (unknown fields are dropped). `observation_saved` activity is logged at most once per 10 minutes. |
| POST | `/progress/:experimentId/complete` | Body `{ quizScore?: 0-100 integer }`. **409** unless the experiment was started and has at least `minObservations` (3) saved observations. Idempotent: keeps the first completion time, may improve `quizScore`, logs `experiment_completed` once. Returns `{ progress, firstCompletion }`. |
| POST | `/progress/:experimentId/start` | Idempotent. First call creates progress (`in_progress`), logs an `experiment_started` activity and moves a matching `assigned` assignment to `in_progress`. Later calls only refresh `lastAccessedAt`. A completed experiment is never reset. Returns `{ progress, firstStart }`. |

**Phase 6 additions:** every progress document now carries `version` (an integer that goes up whenever its content changes) and `clientUpdatedAt`. Existing clients that ignore these fields keep working. Offline devices send their changes through `POST /sync` (below).

## Notifications (any user, own only)

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications` | latest 20 + `unreadCount` |
| PATCH | `/notifications/:id/read` | 404 if it belongs to someone else |
| POST | `/notifications/read-all` | |

## Teacher: student monitoring

| Method | Path | Notes |
|---|---|---|
| GET | `/teacher/students` | `grade, section, q, page, limit`. Each row adds `assigned, assignmentsCompleted, pendingAssignments, experimentsCompleted, learningProgress, lastActiveAt`. |
| GET | `/teacher/students/:id` | the student, this teacher's assignments for them, all their experiment progress (observations, calculations, result, quiz score) and recent activity |

## Practical records

One record per student per experiment. Drafts are private to the student; teachers can read a record once it is `submitted`.

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/records` | **student** | the student's own records (title, status, date, marks, `version`) |
| POST | `/records/generate` | **student** | `{ experimentId, language? }`. Builds the record from the experiment text (in that language) and the student's saved lab data. Needs at least one observation (409 otherwise). Idempotent: an existing record is returned (`created: false`), never overwritten. |
| GET | `/records/:id` | owner student, or any teacher if `submitted`/`reviewed` | 404 for anyone else, and for teachers while it is a draft |
| PUT | `/records/:id` | **student (owner)**, draft only | `title?, language?, performedOn?, sections?` (partial updates). Cannot change status, marks or owner. |
| POST | `/records/:id/refresh` | **student (owner)**, draft only | `{ source: "lab" }` re-imports observations, calculations and result; `{ source: "content", language? }` re-imports title, objective, introduction, equipment and procedure. The conclusion is never touched. |
| POST | `/records/:id/submit` | **student (owner)** | Optional body `{ baseVersion }`: the `version` of the record the device last saw. **409 `RECORD_CHANGED`** if the server copy is different (changed on another device), so a student never submits a copy they have not seen. 409 unless the experiment is completed, there are at least 3 observations and the conclusion has 10+ characters. Locks the record, hands in the matching assignment and notifies the teacher. Returns `{ record, assignmentSubmitted }`. |
| POST | `/records/:id/downloaded` | **student (owner)** | logs a `record_downloaded` activity |

## Offline sync (student) - Phase 6

The app saves every change on the device first and queues it. `POST /sync` replays the queue. The full design, the conflict rule and the
reasons are in `documentation/OFFLINE.md`.

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/sync` | **student** | Body `{ ops: [1..50] }`. Each op: `{ opId, type, experimentId, baseVersion?, clientUpdatedAt?, payload }`. Operations are applied **in the order sent**. HTTP 200 with `{ results: [...], serverTime }` even when some operations are refused; **401/403** for the whole request if not a logged-in student; **400** if the envelope itself is malformed (empty list, more than 50, bad `opId`/`experimentId`). |

Operation types (`type`) and their `payload`:

| type | payload | Effect |
|---|---|---|
| `progress.save` | same fields as `PUT /progress/:id` (`observations`, `calculations`, `result`, `parameters`, `timeSpentSeconds`) | Merges into the student's progress (rules below). Starts the experiment if needed. |
| `progress.complete` | `{ quizScore? }` | Same rules as `POST /progress/:id/complete` (needs the experiment started and at least `minObservations` saved observations). |
| `record.upsert` | `{ clientId, title, language, performedOn?, sections?, stamps? }` | Creates the practical record made offline (student details come from the server, never from the device). If a record for that experiment already exists it is **merged, never duplicated**. |
| `record.update` | `{ title?, language?, performedOn?, sections?, stamps? }` | Merges into the draft record. `stamps` = `{ section: time of the student's edit }`. |

Per-operation result: `{ opId, status, ... }` where `status` is

- `applied` - done. Includes the merged document (`progress` or `record`, with its new `version`), `conflicts[]` if any text lost a conflict, `created` / `firstCompletion` where relevant.
- `duplicate` - this `opId` was already handled (a retry after a lost answer). Nothing is applied again; the **current** server document is returned.
- `rejected` - refused for good, with `code` and `message`; the device must not retry: `VALIDATION`, `UNKNOWN_TYPE`, `NOT_FOUND` (unknown/unpublished experiment), `CONFLICT` (e.g. completing with too few observations), `RECORD_NOT_FOUND`, **`RECORD_LOCKED`** (the record was already submitted or reviewed: sync never changes it; the server copy is returned).
- `error` - a temporary server problem; retry later with the same `opId`. Later operations of the same experiment in that batch come back as
- `skipped` - not processed (kept in order); send again.

**Idempotency.** The outcome of every `applied`/`rejected` operation is stored with its `opId` per user (collection `SyncOp`, forgotten after 30 days).

**Merge rules.** `baseVersion` is the `version` the device last saw. Equal to the server's = the device saw the latest copy, so its data replaces the server's. Otherwise both sides changed: observations are unioned by `label` (newer `recordedAt` wins), steps are unioned, `timeSpentSeconds` takes the larger value; `result`, `calculations` and every record section go to the **newer edit** (`clientUpdatedAt` / `stamps`, never later than the server clock + 5 minutes). The text that lost is returned in `conflicts` (`{field|section, kind: server_newer|client_newer, clientValue|serverValue}`) so the device can show it. Completion is never undone; submitted records are never touched.

## AI tutor

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/ai/status` | any user | `{ configured: boolean }` - whether the server has an API key |
| POST | `/ai/chat` | any user | Body: `message?` (max 500; required in `chat` mode), `mode` (`chat \| hint \| explain_result \| revision \| formula`), `experiment?` (slug), `language` (`en \| kn \| hi`), `history[]` (max 8), `observations[]` (max 20), `calculations[]` (max 10). Returns `{ reply }`. |

Safeguards: the API key is read from the server environment and never sent to the browser; the experiment context comes from the database (by slug), not from the request; student text is wrapped as data and angle brackets are neutralised; the system prompt forbids unsafe instructions and asks for hints rather than finished answers; each person is limited to `AI_RATE_LIMIT_MAX` questions per `AI_RATE_LIMIT_WINDOW_MS`; question text is not stored (only an `ai_question` activity with the mode).

Errors carry a machine-readable `code`: `AI_NOT_CONFIGURED` (503), `AI_UNAVAILABLE` (503: any provider error or timeout), `AI_BUSY` (429: provider busy), `AI_RATE_LIMITED` (429: the person's own limit). The app answers from saved offline hints for any of these.

## Health

`GET /health` - public; reports API and database connection state.

## Collections (Mongoose models)

`User, Subject, Experiment, Assignment, ExperimentProgress, PracticalRecord, StudentActivity, Notification, SyncOp` - see `backend/models/`.

Phase 6 fields: `ExperimentProgress` and `PracticalRecord` gained `version` (content change counter, see `models/plugins/versioned.js`), `clientUpdatedAt`, and `fieldStamps` / `sectionStamps` (time of the newest edit of each field, used by the merge). `SyncOp` stores `{ user, opId (unique per user), type, experiment, outcome }` with a 30-day expiry.
