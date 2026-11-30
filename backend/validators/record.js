const { z } = require('zod');
const { objectId, language } = require('./common');

const text = (max) => z.string().trim().max(max);
const row = z.object({ label: z.string().trim().min(1).max(100), value: text(200), unit: text(20).default('') });

const sections = z.object({
  objective: text(2000),
  introduction: text(4000),
  equipment: z.array(z.string().trim().min(1).max(200)).max(30),
  procedure: z.array(z.string().trim().min(1).max(500)).max(30),
  observations: z.array(row).max(60),
  calculations: text(4000),
  result: text(2000),
  conclusion: text(3000),
}).partial();

const performedOn = z.coerce.date().refine((d) => d.getTime() < Date.now() + 86400000, 'The date cannot be in the future');
const generate = z.object({ experimentId: objectId, language: language.optional() });
const update = z.object({
  title: z.string().trim().min(1).max(150),
  language,
  performedOn,
  sections,
}).partial();
const refresh = z.object({ source: z.enum(['lab', 'content']), language: language.optional() });
const idParam = z.object({ id: objectId });
// Optional: the version of the record the device last saw. A different current version means it changed elsewhere (409).
const submit = z.object({ baseVersion: z.number().int().min(0).optional() });

module.exports = { generate, update, refresh, idParam, submit, sections, performedOn };
