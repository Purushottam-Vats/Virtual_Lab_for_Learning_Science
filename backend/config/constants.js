// An experiment can be marked complete only after this many observations have been recorded.
// (Sent to the frontend in GET /api/experiments/:slug as `minObservations`.)
module.exports = { MIN_OBSERVATIONS: 3, ACTIVITY_THROTTLE_MS: 10 * 60 * 1000 };
