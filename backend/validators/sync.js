const { z } = require('zod');
const { objectId, language } = require('./common');
const progress = require('./progress');
const record = require('./record');

// The envelope is deliberately loose (type is any string): one unknown or invalid operation is rejected on its own
// and never makes the whole batch fail.
const envelope = z.object({
  ops: z.array(z.object({
    opId: z.string().min(8).max(100),
    type: z.string().max(40),
    experimentId: objectId,
    baseVersion: z.number().int().min(0).nullable().optional(),
    clientUpdatedAt: z.coerce.date().optional(),
    payload: z.any().optional(),
  })).min(1).max(50),
});

const stamps = z.record(z.string().max(30), z.coerce.date().transform((d) => d.getTime())).optional();

const payloads = {
  'progress.save': progress.save,
  'progress.complete': progress.complete,
  'record.upsert': z.object({
    clientId: z.string().min(8).max(100),
    title: z.string().trim().min(1).max(150),
    language,
    performedOn: record.performedOn.optional(),
    sections: record.sections.optional(),
    stamps,
  }),
  'record.update': z.object({
    title: z.string().trim().min(1).max(150).optional(),
    language: language.optional(),
    performedOn: record.performedOn.optional(),
    sections: record.sections.optional(),
    stamps,
  }),
};

module.exports = { envelope, payloads };
