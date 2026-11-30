import api from './api';

export const aiService = {
  status: () => api.get('/ai/status').then((r) => r.data.configured),
  chat: (body) => api.post('/ai/chat', body).then((r) => r.data.reply),
};

// Turns a failed request into a short code the UI understands.
export function aiErrorCode(err) {
  const code = err?.response?.data?.code;
  if (code) return code;
  return err?.response ? 'AI_UNAVAILABLE' : 'NETWORK';
}
