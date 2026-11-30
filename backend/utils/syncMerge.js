// Pure merge rules for offline sync (no database access, so they are easy to test). The rule, in one paragraph:
//
//  * `baseVersion` is the `version` of the server copy the device last saw. If it equals the server's current version
//    ("exact"), nobody else changed anything in between, so the device's data simply replaces the server's.
//  * Otherwise both sides changed ("concurrent"). Then:
//      - experiment observations are UNIONED by label (the newer `recordedAt` wins for the same label); a deletion made on
//        a stale device is therefore not applied (documented limitation);
//      - single-value fields (result, calculations, and every record section) are won by the NEWER edit time
//        (`clientUpdatedAt`, clamped so a wrong device clock cannot be in the future). The losing text is reported back in
//        `conflicts` so the device keeps it as a "conflict copy" - nothing is dropped without being returned to a person;
//      - timeSpentSeconds takes the larger value, steps done are unioned, completion is never undone.
//  * A record that is already submitted or reviewed is never changed by sync (the caller checks this).
const MAX_OBSERVATIONS = 60;
const FUTURE_SLACK_MS = 5 * 60 * 1000;

const ms = (v) => {
  if (v === undefined || v === null || v === '') return 0;
  const t = v instanceof Date ? v.getTime() : new Date(v).getTime();
  return Number.isFinite(t) ? t : 0;
};
// A device clock that is ahead of the server by more than 5 minutes is treated as "now".
const clampStamp = (v, now) => { const t = ms(v); return t === 0 ? now : Math.min(t, now + FUTURE_SLACK_MS); };
const plain = (o) => (o && typeof o.toObject === 'function' ? o.toObject() : o);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

function mergeObservations(serverList, incoming, exact) {
  const inc = (incoming || []).map(plain);
  if (exact) return inc.slice(0, MAX_OBSERVATIONS);
  const byLabel = new Map();
  (serverList || []).map(plain).forEach((o) => byLabel.set(o.label, o));
  inc.forEach((o) => {
    const cur = byLabel.get(o.label);
    if (!cur || ms(o.recordedAt) >= ms(cur.recordedAt)) byLabel.set(o.label, { ...o, recordedAt: o.recordedAt || (cur && cur.recordedAt) });
  });
  return [...byLabel.values()].slice(0, MAX_OBSERVATIONS);
}

// server: plain progress document; op: { payload, baseVersion, clientUpdatedAt }.
// Returns { patch, fieldStamps, conflicts } - the caller applies `patch` to the document.
function mergeProgressSave(server, op, now = Date.now()) {
  const p = op.payload || {};
  const stamp = clampStamp(op.clientUpdatedAt, now);
  const exact = op.baseVersion !== undefined && op.baseVersion !== null && op.baseVersion === server.version;
  const stamps = { ...(server.fieldStamps || {}) };
  const patch = {};
  const conflicts = [];

  if (p.observations) patch.observations = mergeObservations(server.observations, p.observations, exact);

  for (const field of ['calculations', 'result']) {
    if (p[field] === undefined) continue;
    if (same(p[field], server[field])) { stamps[field] = Math.max(stamps[field] || 0, stamp); continue; }
    if (exact || stamp >= (stamps[field] || 0)) {
      patch[field] = p[field];
      stamps[field] = Math.max(stamps[field] || 0, stamp);
    } else {
      conflicts.push({ field, kind: 'server_newer', clientValue: p[field] });
    }
  }

  const stepsDone = p.parameters && p.parameters.stepsDone;
  if (stepsDone) {
    const have = (server.parameters && server.parameters.stepsDone) || [];
    patch.stepsDone = exact ? [...stepsDone] : [...new Set([...have, ...stepsDone])].sort((a, b) => a - b);
  }
  if (p.timeSpentSeconds !== undefined) patch.timeSpentSeconds = Math.max(server.timeSpentSeconds || 0, p.timeSpentSeconds);
  return { patch, fieldStamps: stamps, stamp, exact, conflicts };
}

// server: plain record { title, language, performedOn, sections, sectionStamps, version }
// op: { payload: { title?, language?, performedOn?, sections?, stamps? }, baseVersion, clientUpdatedAt }
// Fields without an entry in payload.stamps were not edited by the student (e.g. text generated on the device): they only
// fill in a part the server has empty and never overwrite anything.
function mergeRecordUpdate(server, op, now = Date.now()) {
  const p = op.payload || {};
  const exact = op.baseVersion !== undefined && op.baseVersion !== null && op.baseVersion === server.version;
  const stamps = { ...(server.sectionStamps || {}) };
  const patch = { sections: {} };
  const conflicts = [];

  const incoming = [];
  ['title', 'language', 'performedOn'].forEach((k) => { if (p[k] !== undefined) incoming.push([k, p[k], server[k]]); });
  Object.entries(p.sections || {}).forEach(([k, v]) => incoming.push([k, v, (server.sections || {})[k], true]));

  for (const [key, value, current, isSection] of incoming) {
    const edited = p.stamps && p.stamps[key] !== undefined;
    const stamp = edited ? clampStamp(p.stamps[key], now) : 0;
    const equal = key === 'performedOn' ? ms(value) === ms(current) : same(value, current);
    if (equal) { if (stamp) stamps[key] = Math.max(stamps[key] || 0, stamp); continue; }

    let apply;
    if (!edited) apply = isEmpty(current);                  // generated text only fills an empty part
    else apply = exact || stamp >= (stamps[key] || 0);       // an edit wins if the device saw the latest copy, or if it is newer
    if (apply) {
      if (isSection) patch.sections[key] = value; else patch[key] = value;
      if (edited) {
        // The text that was replaced is handed back to the device so a person can look at it.
        if (!exact && (stamps[key] || 0) > 0 && !isEmpty(current)) conflicts.push({ section: key, kind: 'client_newer', serverValue: current });
        stamps[key] = Math.max(stamps[key] || 0, stamp);
      }
    } else if (edited) {
      conflicts.push({ section: key, kind: 'server_newer', clientValue: value });
    }
  }
  return { patch, sectionStamps: stamps, exact, conflicts };
}

module.exports = { mergeObservations, mergeProgressSave, mergeRecordUpdate, clampStamp, ms, MAX_OBSERVATIONS, FUTURE_SLACK_MS };
