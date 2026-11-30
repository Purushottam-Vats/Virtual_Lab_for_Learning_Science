const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Per-user limit on tutor questions (each question costs money). In memory: resets when the server restarts.
const hits = new Map();

function aiLimiter(req, _res, next) {
  const key = String(req.user._id);
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < env.AI_RATE_LIMIT_WINDOW_MS);
  if (recent.length >= env.AI_RATE_LIMIT_MAX) {
    return next(new ApiError(429, 'You have asked a lot of questions in a short time. Please wait a few minutes and try again.', undefined, 'AI_RATE_LIMITED'));
  }
  recent.push(now);
  hits.set(key, recent);
  return next();
}
aiLimiter.reset = () => hits.clear();

module.exports = aiLimiter;
