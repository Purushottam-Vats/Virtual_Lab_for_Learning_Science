const mongoose = require('mongoose');
const request = require('supertest');
const models = require('../models');
const app = require('../app');

let memoryServer = null;

// Uses TEST_MONGODB_URI when provided (any MongoDB-compatible server); otherwise starts an in-memory
// MongoDB with mongodb-memory-server. Every test file gets its own throw-away database, and the real
// development database (MONGODB_URI) is never touched.
async function connect() {
  const dbName = `vl_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let uri;
  if (process.env.TEST_MONGODB_URI) {
    uri = process.env.TEST_MONGODB_URI.replace(/\/+$/, '');
  } else {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri().replace(/\/+$/, '');
  }
  await mongoose.connect(uri, { dbName });
  await Promise.all(Object.values(models).map((m) => m.init()));
}

async function disconnect() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (memoryServer) await memoryServer.stop();
}

async function clearAll() {
  await Promise.all(Object.values(models).map((m) => m.deleteMany({})));
}

const api = () => request(app);

let counter = 0;
async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `Test User ${counter}`,
    email: `user${counter}_${Date.now()}@example.com`,
    password: 'Passw0rd!',
    role: 'student',
    grade: '9',
    section: 'A',
    ...overrides,
  };
  if (body.role === 'teacher' && body.inviteCode === undefined) body.inviteCode = process.env.TEACHER_INVITE_CODE;
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`registerUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, email: body.email, password: body.password };
}

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// Does an experiment end to end through the real API: observations -> complete -> record -> conclusion -> submit.
async function submitPracticalRecord(token, experiment, { conclusion = 'The readings show that current is proportional to voltage.', observations = 3 } = {}) {
  const auth = bearer(token);
  const obs = Array.from({ length: observations }, (_, i) => ({ label: `Reading ${i + 1}`, value: String(i + 1), unit: 'A', data: { n: i + 1 } }));
  const put = await api().put(`/api/progress/${experiment._id}`).set(auth).send({ observations: obs, calculations: [{ label: 'R', expression: 'V / I', value: '10 ohm' }], result: 'R is constant' });
  if (put.status !== 200) throw new Error(`save failed ${put.status} ${JSON.stringify(put.body)}`);
  const done = await api().post(`/api/progress/${experiment._id}/complete`).set(auth).send({ quizScore: 100 });
  if (done.status !== 200) throw new Error(`complete failed ${done.status} ${JSON.stringify(done.body)}`);
  const gen = await api().post('/api/records/generate').set(auth).send({ experimentId: String(experiment._id) });
  const id = gen.body.record.id;
  await api().put(`/api/records/${id}`).set(auth).send({ sections: { conclusion } });
  const sub = await api().post(`/api/records/${id}/submit`).set(auth);
  if (sub.status !== 200) throw new Error(`submit failed ${sub.status} ${JSON.stringify(sub.body)}`);
  return { id, record: sub.body.record, assignmentSubmitted: sub.body.assignmentSubmitted };
}

module.exports = { connect, disconnect, clearAll, api, registerUser, bearer, submitPracticalRecord };
