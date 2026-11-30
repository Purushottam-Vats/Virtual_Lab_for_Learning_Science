// Small helpers shared by the offline modules (no dependencies).
export const uuid = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const hex = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
};

export const isOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false);

// An axios error without a response means the request never reached the server (offline, DNS, timeout, server down).
export const isNetworkError = (err) => !!err && !err.response;

export const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export const progressKey = (userId, experimentId) => `${userId}|${experimentId}`;
export const withTimeout = (promise, ms) => new Promise((resolve) => {
  const id = setTimeout(() => resolve(undefined), ms);
  Promise.resolve(promise).then((v) => { clearTimeout(id); resolve(v); }, () => { clearTimeout(id); resolve(undefined); });
});
