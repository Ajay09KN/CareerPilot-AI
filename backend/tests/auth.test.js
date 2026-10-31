import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { startHarness, client, registerUser, HEADER } from './helpers/harness.js';
import { User } from '../src/models/index.js';
import { env } from '../src/config/env.js';

let h;
beforeAll(async () => { h = await startHarness(); });
afterAll(async () => { await h.close(); });

describe('registration', () => {
  it('registers, hashes the password and sets an HTTP-only cookie', async () => {
    const c = client(h.app);
    const res = await c.post('/api/auth/register').send({ name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'Secret123' });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('ada@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.preferences.theme).toBe('dark');
    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/cp_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    const stored = await User.findOne({ email: 'ada@example.com' }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('Secret123');
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate emails (case-insensitive)', async () => {
    const c = client(h.app);
    const res = await c.post('/api/auth/register').send({ name: 'Ada Two', email: 'ADA@example.com', password: 'Secret123' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it.each([
    [{ name: 'A', email: 'a@b.co', password: 'Secret123' }, 'name'],
    [{ name: 'Valid Name', email: 'nope', password: 'Secret123' }, 'email'],
    [{ name: 'Valid Name', email: 'v@b.co', password: 'short1' }, 'password'],
    [{ name: 'Valid Name', email: 'v@b.co', password: 'onlyletters' }, 'password'],
  ])('validates input %#', async (body, field) => {
    const res = await client(h.app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message.toLowerCase()).toContain(field);
  });

  it('is not vulnerable to NoSQL operator injection on login', async () => {
    const res = await client(h.app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});

describe('login, sessions and protected routes', () => {
  it('logs in with valid credentials and rejects invalid ones with a generic message', async () => {
    const { body } = await registerUser(h.app);
    const c = client(h.app);
    const ok = await c.post('/api/auth/login').send({ email: body.email, password: body.password });
    expect(ok.status).toBe(200);
    const bad = await c.post('/api/auth/login').send({ email: body.email, password: 'WrongPass1' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await c.post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass1' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);
  });

  it('blocks protected routes without a session and allows them with one', async () => {
    const anon = client(h.app);
    expect((await anon.get('/api/dashboard')).status).toBe(401);
    expect((await anon.get('/api/profile')).status).toBe(401);
    const { c } = await registerUser(h.app);
    expect((await c.get('/api/auth/me')).status).toBe(200);
    expect((await c.get('/api/dashboard')).status).toBe(200);
  });

  it('logout clears the session', async () => {
    const { c } = await registerUser(h.app);
    expect((await c.post('/api/auth/logout')).status).toBe(200);
    expect((await c.get('/api/auth/me')).status).toBe(401);
  });

  it('handles expired and tampered tokens', async () => {
    const { user } = await registerUser(h.app);
    const expired = jwt.sign({ sub: user.id, tv: 0 }, env.jwtSecret, { expiresIn: -10 });
    const r1 = await request(h.app).get('/api/auth/me').set(...HEADER).set('Cookie', `cp_token=${expired}`);
    expect(r1.status).toBe(401);
    expect(r1.body.error.code).toBe('TOKEN_EXPIRED');
    const forged = jwt.sign({ sub: user.id, tv: 0 }, 'some-other-secret-some-other-secret-1234');
    const r2 = await request(h.app).get('/api/auth/me').set(...HEADER).set('Cookie', `cp_token=${forged}`);
    expect(r2.status).toBe(401);
    expect(r2.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects state-changing requests without the custom header', async () => {
    const res = await request(h.app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });
});

describe('password management', () => {
  it('changes password and revokes other sessions', async () => {
    const { c, body } = await registerUser(h.app);
    const other = client(h.app);
    await other.post('/api/auth/login').send({ email: body.email, password: body.password });
    const wrong = await c.post('/api/auth/change-password').send({ currentPassword: 'Nope12345', newPassword: 'NewPass123' });
    expect(wrong.status).toBe(400);
    const ok = await c.post('/api/auth/change-password').send({ currentPassword: body.password, newPassword: 'NewPass123' });
    expect(ok.status).toBe(200);
    expect((await c.get('/api/auth/me')).status).toBe(200); // this device stays logged in
    expect((await other.get('/api/auth/me')).status).toBe(401); // other device is logged out
    expect((await client(h.app).post('/api/auth/login').send({ email: body.email, password: 'NewPass123' })).status).toBe(200);
  });

  it('forgot/reset flow: same response for unknown emails, token is single-use and expires', async () => {
    const { body } = await registerUser(h.app);
    const c = client(h.app);
    const known = await c.post('/api/auth/forgot-password').send({ email: body.email });
    const unknown = await c.post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(known.status).toBe(200);
    expect(unknown.body).toEqual(known.body);

    const raw = crypto.randomBytes(32).toString('hex');
    await User.updateOne({ email: body.email }, { passwordResetTokenHash: crypto.createHash('sha256').update(raw).digest('hex'), passwordResetExpires: new Date(Date.now() + 60000) });
    expect((await c.post('/api/auth/reset-password').send({ token: raw, password: 'Weak' })).status).toBe(400);
    const done = await c.post('/api/auth/reset-password').send({ token: raw, password: 'Reset12345' });
    expect(done.status).toBe(200);
    expect((await c.post('/api/auth/reset-password').send({ token: raw, password: 'Reset12345' })).status).toBe(400);
    expect((await c.post('/api/auth/login').send({ email: body.email, password: 'Reset12345' })).status).toBe(200);

    const expired = crypto.randomBytes(32).toString('hex');
    await User.updateOne({ email: body.email }, { passwordResetTokenHash: crypto.createHash('sha256').update(expired).digest('hex'), passwordResetExpires: new Date(Date.now() - 1000) });
    const r = await c.post('/api/auth/reset-password').send({ token: expired, password: 'Another1234' });
    expect(r.status).toBe(400);
    expect(r.body.error.code).toBe('RESET_TOKEN_INVALID');
  });
});

describe('account deletion', () => {
  it('requires password + confirmation and removes all user data', async () => {
    const { c, body, user } = await registerUser(h.app);
    await c.put('/api/profile').send({ fullName: 'Delete Me', skills: [{ name: 'HTML', level: 'beginner' }] });
    await c.post('/api/progress/log').send({ minutes: 30 });
    expect((await c.delete('/api/auth/account').send({ password: body.password, confirm: 'nope' })).status).toBe(400);
    expect((await c.delete('/api/auth/account').send({ password: 'WrongPass1', confirm: 'DELETE' })).status).toBe(400);
    const res = await c.delete('/api/auth/account').send({ password: body.password, confirm: 'DELETE' });
    expect(res.status).toBe(200);
    expect(await User.countDocuments({ _id: user.id })).toBe(0);
    const { StudentProfile, ProgressRecord, UserPreferences } = await import('../src/models/index.js');
    expect(await StudentProfile.countDocuments({ user: user.id })).toBe(0);
    expect(await ProgressRecord.countDocuments({ user: user.id })).toBe(0);
    expect(await UserPreferences.countDocuments({ user: user.id })).toBe(0);
    expect((await c.get('/api/auth/me')).status).toBe(401);
  });
});
