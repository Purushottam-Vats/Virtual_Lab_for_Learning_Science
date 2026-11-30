const asyncHandler = require('../utils/asyncHandler');
const { processBatch } = require('../services/syncService');

// POST /api/sync - replays operations that were queued on a device while it was offline. See documentation/OFFLINE.md.
exports.run = asyncHandler(async (req, res) => {
  const results = await processBatch(req.user, req.body.ops, Date.now());
  res.json({ success: true, results, serverTime: new Date().toISOString() });
});
