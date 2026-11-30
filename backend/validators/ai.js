const { z } = require('zod');
const { language } = require('./common');
const { MODES } = require('../services/aiService');

const chat = z.object({
  message: z.string().trim().max(500, 'Please keep your question under 500 characters').optional(),
  mode: z.enum(MODES).default('chat'),
  experiment: z.string().trim().max(80).optional(),
  language: language.default('en'),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) })).max(8).default([]),
  observations: z.array(z.object({ label: z.string().max(100), value: z.string().max(200), unit: z.string().max(20).default('') })).max(20).default([]),
  calculations: z.array(z.object({ label: z.string().max(100), expression: z.string().max(200).default(''), value: z.string().max(100) })).max(10).default([]),
}).refine((d) => d.mode !== 'chat' || (d.message && d.message.length > 0), { message: 'Type a question first', path: ['message'] });

module.exports = { chat };
