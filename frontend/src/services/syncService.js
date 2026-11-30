import api from './api';

// Sends queued offline changes. `skipAuthExpiry`: a 401 here must NOT log the student out (that would drop the unsynced work
// from the screen); the sync engine pauses instead and asks them to sign in again.
export const pushOps = (ops) => api.post('/sync', { ops }, { skipAuthExpiry: true, timeout: 25000 }).then((r) => r.data);
