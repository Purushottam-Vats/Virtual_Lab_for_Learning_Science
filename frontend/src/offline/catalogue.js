// A local copy of the catalogue (subjects, experiment lists, experiment details, the student's progress list), kept in the
// device database and keyed by user. The network is tried first; if it cannot be reached the saved copy is used.
// (The service worker also keeps a copy of the same GET responses - see vite.config.js. This layer is the one the app relies on.)
import { getDb } from './db';
import { getActiveUser } from './activeUser';
import { isNetworkError } from './util';

const stable = (v) => JSON.stringify(v, (_k, val) => (val && typeof val === 'object' && !Array.isArray(val)
  ? Object.fromEntries(Object.entries(val).filter(([, x]) => x !== undefined && x !== '').sort(([a], [b]) => a.localeCompare(b)))
  : val));
const keyFor = (uid, kind, parts) => `${uid}|${kind}|${stable(parts)}`;
export const FULL_LIST = (lang) => ({ lang, limit: 100 }); // what prefetch stores; the offline filter works on it

export async function cachedRead(kind, parts, fetcher, { fallback, readThrough = true } = {}) {
  const uid = getActiveUser();
  if (!uid) return fetcher();
  let db;
  try { db = await getDb(); } catch { return fetcher(); }
  try {
    const data = await fetcher();
    db.put('catalogue', { key: keyFor(uid, kind, parts), userId: uid, kind, data, cachedAt: Date.now() }).catch(() => {});
    return data;
  } catch (err) {
    if (!isNetworkError(err)) throw err;
    const hit = await db.get('catalogue', keyFor(uid, kind, parts)).catch(() => null);
    if (hit && readThrough) return hit.data;
    if (fallback) { const out = await fallback({ db, uid }); if (out !== undefined) return out; }
    if (hit) return hit.data;
    throw err;
  }
}

export async function putMeta(db, uid, name, value) { return db.put('meta', { key: `${uid}|${name}`, userId: uid, value }); }
export async function getMeta(db, uid, name) { return (await db.get('meta', `${uid}|${name}`))?.value; }

// The library page offline: filter/page the saved full list on the device (same rules as GET /api/experiments).
export async function experimentsFallback({ db, uid }, params = {}) {
  const lang = params.lang || 'en';
  const full = await db.get('catalogue', keyFor(uid, 'experiments', [FULL_LIST(lang)]));
  if (!full) return undefined;
  const { subject, difficulty, q, page = 1, limit = 20 } = params;
  const needle = (q || '').toLowerCase();
  let items = full.data.experiments;
  if (subject) items = items.filter((e) => e.subject && (e.subject.key === subject.toLowerCase() || e.subject.id === subject));
  if (difficulty) items = items.filter((e) => e.difficulty === difficulty);
  if (needle) items = items.filter((e) => [e.title, e.topic, ...(e.tags || [])].some((x) => String(x || '').toLowerCase().includes(needle)));
  const total = items.length;
  const start = (page - 1) * limit;
  return { success: true, experiments: items.slice(start, start + limit), pagination: { page, limit, total, pages: Math.ceil(total / limit) }, offline: true };
}

// The student's progress list offline: built from the local progress copies and the saved experiment list.
export async function myProgressFallback({ db, uid }, lang = 'en') {
  const full = await db.get('catalogue', keyFor(uid, 'experiments', [FULL_LIST(lang)]))
    || (await db.listByUser('catalogue', uid)).find((c) => c.kind === 'experiments');
  if (!full) return undefined;
  const byId = new Map(full.data.experiments.map((e) => [e.id, e]));
  const docs = await db.listByUser('progress', uid);
  return docs.filter((d) => byId.has(d.experimentId)).map((d) => ({
    id: d.key, status: d.doc.status, observations: d.doc.observations, experiment: byId.get(d.experimentId), offline: true,
  }));
}
