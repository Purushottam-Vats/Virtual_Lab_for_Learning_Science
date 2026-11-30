const mongoose = require('mongoose');
const { Schema } = mongoose;

// Remembers the outcome of every offline operation the server has handled, so a device that did not receive the answer
// (dropped connection) can send the SAME operation again and get the same outcome without anything being applied twice.
const syncOpSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    opId: { type: String, required: true, maxlength: 100 },
    type: { type: String, required: true },
    experiment: { type: Schema.Types.ObjectId, ref: 'Experiment' },
    outcome: { type: Schema.Types.Mixed, required: true }, // { status, code?, message?, conflicts?, firstCompletion?, created? }
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }, // forgotten after 30 days
  },
  { versionKey: false }
);
syncOpSchema.index({ user: 1, opId: 1 }, { unique: true });

module.exports = mongoose.model('SyncOp', syncOpSchema);
