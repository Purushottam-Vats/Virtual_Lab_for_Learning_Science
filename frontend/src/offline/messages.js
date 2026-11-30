// Plain-language messages for the errors the offline layer raises itself (err.offlineCode). Kept in one place so that they
// are translated (en/kn/hi) like everything else.
import { tr } from '../translations';

export class OfflineActionError extends Error {
  constructor(code, detail) {
    super(code);
    this.name = 'OfflineActionError';
    this.offlineCode = code;
    this.detail = detail;
  }
}

export function offlineMessage(err) {
  switch (err && err.offlineCode) {
    case 'NEEDS_CONNECTION': return tr('offline.err.needsConnection', 'This needs an internet connection. Your work is safe on this device. Connect and try again.');
    case 'SYNC_PENDING': return tr('offline.err.syncPending', 'Your latest changes have not reached the server yet. Wait until the badge at the top says Online, then try again.');
    case 'NO_OBSERVATIONS': return tr('offline.err.noObservations', 'Record at least one observation in the lab before creating a practical record.');
    case 'NOT_CACHED': return tr('offline.err.notCached', 'This experiment has not been saved on this device yet. Open it once while you are online.');
    case 'LOCKED': return tr('offline.err.locked', 'This record has been submitted, so it can no longer be changed.');
    case 'NOT_ENOUGH': return tr('offline.err.notEnough', 'Record at least {n} observations before finishing.', { n: err.detail });
    case 'STORAGE_FULL': return tr('offline.err.storageFull', 'The storage on this device is full, so your change could not be saved here. Free some space and try again.');
    default: return null;
  }
}
