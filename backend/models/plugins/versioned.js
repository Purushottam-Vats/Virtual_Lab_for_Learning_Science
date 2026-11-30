// Adds a `version` counter that goes up by one every time the CONTENT of a document changes (not for bookkeeping fields such
// as lastAccessedAt or syncedAt). Offline devices send the version they last saw (`baseVersion`) so the server can tell
// "you saw the latest copy" from "someone else changed it meanwhile" (see documentation/OFFLINE.md).
const BOOKKEEPING = new Set(['lastAccessedAt', 'syncedAt', 'updatedAt', 'version', 'clientUpdatedAt', 'fieldStamps', 'sectionStamps']);

module.exports = function versioned(schema) {
  schema.add({ version: { type: Number, default: 0, min: 0 } });
  schema.pre('save', function bumpVersion() {
    const changed = this.isNew || this.modifiedPaths().some((p) => !BOOKKEEPING.has(p.split('.')[0]));
    if (changed) this.version = (this.version || 0) + 1;
  });
};
