import mongoose from 'mongoose';
import request from 'supertest';
import crypto from 'node:crypto';
import { createApp } from '../../src/app.js';
import { seedCatalog } from '../../src/services/resourceService.js';
import { setProvider } from '../../src/services/ai/index.js';
import { createFakeAI } from './fakeAI.js';

/**
 * Connects to MongoDB for tests.
 *  - MONGODB_TEST_URI (e.g. mongodb://127.0.0.1:27017) uses that server with a throw-away database, or
 *  - otherwise mongodb-memory-server downloads and starts a real mongod automatically.
 */
export async function startHarness() {
  let mem = null;
  let base = process.env.MONGODB_TEST_URI;
  if (!base) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mem = await MongoMemoryServer.create();
    base = mem.getUri();
  }
  const dbName = `cp_test_${crypto.randomBytes(5).toString('hex')}`;
  const u = new URL(base);
  u.pathname = `/${dbName}`;
  const uri = u.toString();
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await mongoose.syncIndexes();
  await seedCatalog();
  const app = createApp();
  const ai = createFakeAI();
  setProvider(ai.provider);

  return {
    app,
    ai,
    async close() {
      setProvider(null);
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
      if (mem) await mem.stop();
    },
  };
}

export const HEADER = ['X-Requested-With', 'CareerPilot'];

/** A supertest agent that keeps cookies and always sends the required custom header. */
export function client(app) {
  const agent = request.agent(app);
  const wrap = {};
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
    wrap[m] = (url) => agent[m](url).set(...HEADER);
  }
  return wrap;
}

let counter = 0;
export async function registerUser(app, overrides = {}) {
  counter += 1;
  const c = client(app);
  const body = { name: `Test User ${counter}`, email: `user${counter}_${crypto.randomBytes(3).toString('hex')}@example.com`, password: 'Passw0rdTest', ...overrides };
  const res = await c.post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { c, user: res.body.user, body };
}

export const goodProfile = {
  fullName: 'Asha Verma',
  educationLevel: 'bachelors',
  degree: 'B.Tech Computer Science',
  branch: 'CSE',
  academicYear: '3rd year',
  skills: [{ name: 'reactjs', level: 'beginner' }, { name: 'HTML', level: 'intermediate' }, { name: 'js', level: 'intermediate' }, { name: 'CSS', level: 'intermediate' }],
  experienceLevel: 'beginner',
  careerInterests: ['web development', 'startups'],
  targetRole: 'Full Stack Developer',
  learningStyle: 'hands-on',
  studyHoursPerWeek: 10,
  preferredDurationWeeks: 24,
};

export async function onboard(c, profile = goodProfile) {
  const res = await c.post('/api/profile/onboarding').send(profile);
  if (res.status !== 200) throw new Error(`onboarding failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}
