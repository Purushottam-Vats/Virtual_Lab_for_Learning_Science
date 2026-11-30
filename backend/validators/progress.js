const { z } = require('zod');
const { objectId, language } = require('./common');

const dataValue = z.union([z.number().finite(), z.string().max(100), z.boolean(), z.null()]);

const observation = z.object({
  label: z.string().trim().min(1).max(100),
  value: z.string().trim().max(200),
  unit: z.string().trim().max(20).default(''),
  data: z.record(z.string().max(30), dataValue).refine((o) => Object.keys(o).length <= 12, 'Too many data fields').optional(),
  recordedAt: z.coerce.date().optional(),
});

const calculation = z.object({
  label: z.string().trim().min(1).max(100),
  expression: z.string().trim().max(200).default(''),
  value: z.string().trim().max(100),
});

// Unknown keys (status, completedAt, quizScore, user ...) are stripped: progress can only be COMPLETED through /complete.
const save = z.object({
  observations: z.array(observation).max(60),
  calculations: z.array(calculation).max(20),
  result: z.string().trim().max(2000),
  parameters: z.object({ stepsDone: z.array(z.number().int().min(0).max(60)).max(60) }).partial(),
  timeSpentSeconds: z.number().int().min(0).max(86400),
}).partial();

const complete = z.object({ quizScore: z.number().int().min(0).max(100).optional() });

const experimentParam = z.object({ experimentId: objectId });
const listQuery = z.object({ lang: language.default('en') });

module.exports = { save, complete, experimentParam, listQuery };
