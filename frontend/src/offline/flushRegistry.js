// Screens with typed-but-not-yet-saved text (the lab, the record editor) register a "save now" function here. Before the app
// updates itself or logs out, flushAll() asks every screen to write what it has to the device first.
const flushers = new Set();
export function registerFlush(fn) { flushers.add(fn); return () => flushers.delete(fn); }
// Resolves true when every screen saved what it had (a screen returns false when it could not, e.g. a form with an error).
export async function flushAll() {
  const results = await Promise.all([...flushers].map((fn) => Promise.resolve().then(fn).then((r) => r !== false, () => false)));
  return results.every(Boolean);
}
