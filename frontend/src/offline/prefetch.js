// After sign-in (and now and then), quietly save the whole experiment catalogue in the student's current language, so that
// every experiment can be opened offline, not only the ones visited before. It is a few KB of text per experiment.
import { labService } from '../services/labService';
import { getDb } from './db';
import { FULL_LIST, getMeta, putMeta } from './catalogue';
import { isOnline } from './util';

const MAX_AGE = 12 * 60 * 60 * 1000;
let running = false;

export async function prefetchCatalogue(userId, lang, { force = false } = {}) {
  if (running || !userId || !isOnline()) return false;
  running = true;
  try {
    const db = await getDb();
    const last = await getMeta(db, userId, `prefetch-${lang}`);
    if (!force && last && Date.now() - last < MAX_AGE) return false;
    await labService.subjects(lang);
    const list = await labService.experiments(FULL_LIST(lang));
    for (const e of list.experiments) {
      if (!isOnline()) return false;
      await labService.experiment(e.slug, lang); // eslint-disable-line no-await-in-loop
    }
    await putMeta(db, userId, `prefetch-${lang}`, Date.now());
    return true;
  } catch {
    return false; // best effort: it will be tried again next time
  } finally {
    running = false;
  }
}
