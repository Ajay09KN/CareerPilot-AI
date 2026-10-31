import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startHarness, registerUser, onboard, client } from './helpers/harness.js';
import { AIError } from '../src/services/ai/errors.js';
import { Notification, Suggestion, RoadmapTask, ProgressRecord } from '../src/models/index.js';

let h;
beforeAll(async () => { h = await startHarness(); });
afterAll(async () => { await h.close(); });

describe('profile and onboarding', () => {
  it('saves onboarding, normalises skills, resolves the target role and marks onboarding complete', async () => {
    const { c } = await registerUser(h.app);
    const out = await onboard(c);
    expect(out.onboardingCompleted).toBe(true);
    const names = out.profile.skills.map((s) => s.name).sort();
    expect(names).toEqual(['CSS', 'HTML', 'JavaScript', 'React']);
    expect(out.profile.targetRoleId).toBe('fullstack');
    expect(out.profile.targetRole).toBe('Full-Stack Developer');
    const me = await c.get('/api/auth/me');
    expect(me.body.user.onboardingCompleted).toBe(true);
    expect(me.body.user.name).toBe('Asha Verma');
  });

  it('allows skipping optional fields and editing later', async () => {
    const { c } = await registerUser(h.app);
    expect((await c.post('/api/profile/onboarding').send({ fullName: 'Min Imal' })).status).toBe(200);
    const upd = await c.put('/api/profile').send({ studyHoursPerWeek: 15, careerInterests: ['ai'] });
    expect(upd.status).toBe(200);
    expect(upd.body.profile.studyHoursPerWeek).toBe(15);
    expect((await c.put('/api/profile').send({ studyHoursPerWeek: 999 })).status).toBe(400);
    expect((await c.put('/api/profile').send({ unknownField: 1 })).status).toBe(400);
  });
});

describe('career advisor', () => {
  it('requires some profile data, then stores structured recommendations with real resources only', async () => {
    const { c } = await registerUser(h.app);
    const early = await c.post('/api/careers/recommend').send({});
    expect(early.status).toBe(400);
    expect(early.body.error.code).toBe('PROFILE_INCOMPLETE');
    await onboard(c);
    const res = await c.post('/api/careers/recommend').send({ count: 2 });
    expect(res.status).toBe(201);
    const rec = res.body.recommendation;
    expect(rec.recommendations).toHaveLength(2);
    const first = rec.recommendations[0];
    expect(first.role).toBe('Full-Stack Developer');
    expect(first.id).toBeTruthy();
    // unknown catalog keys from the model are dropped, known ones become real links
    expect(first.resources.map((r) => r.key)).toEqual(['mdn-js']);
    expect(first.resources[0].url).toMatch(/^https:\/\//);
    const latest = await c.get('/api/careers/latest');
    expect(latest.body.recommendation.id).toBe(rec.id);
  });

  it('compares career paths from the structured catalog', async () => {
    const { c } = await registerUser(h.app);
    await onboard(c);
    const res = await c.post('/api/careers/compare').send({ roleIds: ['frontend', 'backend', 'devops'] });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(3);
    const front = res.body.items.find((i) => i.id === 'frontend');
    const dev = res.body.items.find((i) => i.id === 'devops');
    expect(front.skillCoverage).toBeGreaterThan(dev.skillCoverage);
    expect(front.estimatedWeeks.forYou).toBeGreaterThan(0);
    expect((await c.post('/api/careers/compare').send({ roleIds: ['frontend'] })).status).toBe(400);
  });
});

describe('AI failure handling', () => {
  it('returns a clear, retryable error and stores nothing when the AI is down', async () => {
    const { c } = await registerUser(h.app);
    await onboard(c);
    h.ai.failNext();
    const res = await c.post('/api/careers/recommend').send({});
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_UNAVAILABLE');
    expect(res.body.error.retryable).toBe(true);
    expect((await c.get('/api/careers/latest')).body.recommendation).toBeNull();
    // retry works
    expect((await c.post('/api/careers/recommend').send({})).status).toBe(201);
  });

  it('reports invalid AI output instead of fabricating a result', async () => {
    const { c } = await registerUser(h.app);
    await onboard(c);
    h.ai.state.invalid = true;
    const res = await c.post('/api/roadmaps/generate').send({ role: 'Full-Stack Developer' });
    h.ai.state.invalid = false;
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_INVALID_OUTPUT');
    expect((await c.get('/api/roadmaps')).body.items).toHaveLength(0);
  });

  it('surfaces rate limits from the provider', async () => {
    const { c } = await registerUser(h.app);
    await onboard(c);
    h.ai.failNext(new AIError('slow down', { status: 429, code: 'AI_RATE_LIMITED', retryable: true }));
    const res = await c.post('/api/projects/recommend').send({});
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('AI_RATE_LIMITED');
  });
});

describe('roadmaps', () => {
  let c;
  let roadmapId;
  beforeAll(async () => {
    ({ c } = await registerUser(h.app));
    await onboard(c);
  });

  it('generates and persists a roadmap with stages, weeks, modules and tasks', async () => {
    const res = await c.post('/api/roadmaps/generate').send({ role: 'full stack developer' });
    expect(res.status).toBe(201);
    const rm = res.body.roadmap;
    roadmapId = rm.id;
    expect(rm.role).toBe('Full-Stack Developer');
    expect(rm.roleId).toBe('fullstack');
    expect(rm.tasks).toHaveLength(5);
    expect(rm.stats.totalTasks).toBe(5);
    expect(rm.progress.percent).toBe(0);
    expect(rm.stages.map((s) => s.name)).toEqual(['Beginner', 'Intermediate']);
    expect(rm.tasks[0].resources[0].url).toMatch(/^https:/);
    // comes back from the database when revisited (and after "logout/login")
    const again = await c.get(`/api/roadmaps/${roadmapId}`);
    expect(again.body.roadmap.tasks).toHaveLength(5);
  });

  it('refuses a duplicate in-progress roadmap for the same role unless forced', async () => {
    const res = await c.post('/api/roadmaps/generate').send({ role: 'Full-Stack Developer' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROADMAP_EXISTS');
  });

  it('completes tasks, updates progress, logs study time and reaches milestones once', async () => {
    const rm = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    const [t1, t2, t3] = rm.tasks;
    const r1 = await c.patch(`/api/roadmaps/tasks/${t1.id}`).send({ status: 'done', minutesSpent: 90 });
    expect(r1.status).toBe(200);
    expect(r1.body.roadmap.progress.doneTasks).toBe(1);
    expect(r1.body.achievements.map((a) => a.key)).toContain('first_task');
    await c.patch(`/api/roadmaps/tasks/${t2.id}`).send({ status: 'done' }); // week 1 complete -> milestone 0
    await c.patch(`/api/roadmaps/tasks/${t3.id}`).send({ status: 'done' }); // (t3 is week 2)

    const notes = await Notification.find({ type: 'milestone', dedupeKey: new RegExp(`^milestone:${roadmapId}`) });
    expect(notes).toHaveLength(1);
    expect(await Suggestion.countDocuments({ type: 'next_step', 'payload.roadmapId': roadmapId })).toBe(1);

    // toggling a task off and on again must not duplicate the notification/suggestion
    await c.patch(`/api/roadmaps/tasks/${t2.id}`).send({ status: 'todo' });
    await c.patch(`/api/roadmaps/tasks/${t2.id}`).send({ status: 'done' });
    expect(await Notification.countDocuments({ type: 'milestone', dedupeKey: new RegExp(`^milestone:${roadmapId}`) })).toBe(1);
    expect(await Suggestion.countDocuments({ type: 'next_step', 'payload.roadmapId': roadmapId })).toBe(1);

    const fresh = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    expect(fresh.progress.doneTasks).toBe(3);
    expect(fresh.progress.percent).toBe(60);
    expect(fresh.milestones[0].reached).toBe(true);
    expect(fresh.nextTask.status).not.toBe('done');
    const prog = await c.get('/api/progress');
    expect(prog.body.totals.tasksDone).toBe(3);
    expect(prog.body.totals.hours).toBeGreaterThan(1.4);
    expect(prog.body.streak.current).toBe(1);
  });

  it('keeps study-time totals correct when a task is un-completed', async () => {
    const before = (await c.get('/api/progress')).body.totals.hours;
    const rm = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    const t1 = rm.tasks[0];
    await c.patch(`/api/roadmaps/tasks/${t1.id}`).send({ status: 'todo' });
    const after = (await c.get('/api/progress')).body.totals.hours;
    expect(after).toBeCloseTo(before - 1.5, 1);
    await c.patch(`/api/roadmaps/tasks/${t1.id}`).send({ status: 'done', minutesSpent: 90 });
    expect((await c.get('/api/progress')).body.totals.hours).toBeCloseTo(before, 1);
  });

  it('suggests extra practice after repeated struggles and adds it only when accepted', async () => {
    const rm = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    const target = rm.tasks.find((t) => t.status !== 'done');
    const a = await c.post(`/api/roadmaps/tasks/${target.id}/struggle`).send({ note: 'closures confuse me' });
    expect(a.body.suggestion).toBeNull();
    const b = await c.post(`/api/roadmaps/tasks/${target.id}/struggle`).send({});
    expect(b.body.suggestion.type).toBe('roadmap_adaptation');
    const dup = await c.post(`/api/roadmaps/tasks/${target.id}/struggle`).send({});
    expect(dup.body.struggleCount).toBe(3);

    const before = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap.tasks.length;
    const acc = await c.post(`/api/suggestions/${b.body.suggestion.id}/respond`).send({ action: 'accept' });
    expect(acc.status).toBe(200);
    expect(acc.body.result.task.addedBy).toBe('adaptation');
    const after = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    expect(after.tasks.length).toBe(before + 1);
    // the practice task sits immediately after the struggled task
    const idx = after.tasks.findIndex((t) => t.id === target.id);
    expect(after.tasks[idx + 1].title).toMatch(/^Extra practice/);
  });

  it('pauses and resumes, and adds a custom task', async () => {
    expect((await c.patch(`/api/roadmaps/${roadmapId}`).send({ status: 'paused' })).body.roadmap.status).toBe('paused');
    expect((await c.patch(`/api/roadmaps/${roadmapId}`).send({ status: 'active' })).body.roadmap.status).toBe('active');
    const t = await c.post(`/api/roadmaps/${roadmapId}/tasks`).send({ title: 'Read a blog post', estimatedHours: 0.5 });
    expect(t.status).toBe(201);
    expect(t.body.task.addedBy).toBe('user');
  });

  it('adapts a roadmap without losing completed work, and only resets on explicit confirmation', async () => {
    const before = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    const doneIds = before.tasks.filter((t) => t.status === 'done').map((t) => t.id);
    expect(doneIds.length).toBeGreaterThan(0);

    const adapt = await c.post(`/api/roadmaps/${roadmapId}/regenerate`).send({ mode: 'adapt', notes: 'I now have 5 hours a week' });
    expect(adapt.status).toBe(200);
    const after = adapt.body.roadmap;
    for (const id of doneIds) expect(after.tasks.find((t) => t.id === id)?.status).toBe('done');
    expect(after.tasks.some((t) => /\(adapted\)/.test(t.title))).toBe(true);
    expect(after.generation.version).toBe(2);
    expect(after.tasks.some((t) => t.addedBy === 'user')).toBe(true); // user-added tasks survive adaptation
    expect(after.progress.doneTasks).toBe(doneIds.length);
    // new tasks continue the timeline after completed weeks
    const maxDoneWeek = Math.max(...before.tasks.filter((t) => t.status === 'done').map((t) => t.week));
    expect(Math.min(...after.tasks.filter((t) => /\(adapted\)/.test(t.title)).map((t) => t.week))).toBeGreaterThan(maxDoneWeek);

    const noConfirm = await c.post(`/api/roadmaps/${roadmapId}/regenerate`).send({ mode: 'reset' });
    expect(noConfirm.status).toBe(400);
    expect(noConfirm.body.error.code).toBe('CONFIRM_REQUIRED');
    expect((await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap.progress.doneTasks).toBe(doneIds.length);

    const reset = await c.post(`/api/roadmaps/${roadmapId}/regenerate`).send({ mode: 'reset', confirmReset: true });
    expect(reset.status).toBe(200);
    expect(reset.body.roadmap.progress.doneTasks).toBe(0);
  });

  it('never loses data when regeneration fails', async () => {
    const before = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    await c.patch(`/api/roadmaps/tasks/${before.tasks[0].id}`).send({ status: 'done' });
    h.ai.failNext();
    const res = await c.post(`/api/roadmaps/${roadmapId}/regenerate`).send({ mode: 'adapt' });
    expect(res.status).toBe(503);
    const after = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    expect(after.tasks.length).toBe(before.tasks.length);
    expect(after.progress.doneTasks).toBe(1);
    expect(await RoadmapTask.countDocuments({ roadmap: roadmapId })).toBe(before.tasks.length);
  });

  it('generates an AI weekly plan that only links real tasks', async () => {
    const res = await c.post('/api/suggestions/generate').send({ type: 'weekly_plan' });
    expect(res.status).toBe(201);
    const sessions = res.body.suggestion.payload.plan.days[0].sessions;
    expect(sessions[0].taskId).toBeTruthy();
    expect(sessions[1].taskId).toBeNull(); // the invented id was discarded
  });

  it('isolates roadmaps and tasks between users', async () => {
    const { c: other } = await registerUser(h.app);
    const rm = (await c.get(`/api/roadmaps/${roadmapId}`)).body.roadmap;
    expect((await other.get(`/api/roadmaps/${roadmapId}`)).status).toBe(404);
    expect((await other.patch(`/api/roadmaps/tasks/${rm.tasks[0].id}`).send({ status: 'done' })).status).toBe(404);
    expect((await other.delete(`/api/roadmaps/${roadmapId}`)).status).toBe(404);
    expect((await other.get('/api/roadmaps')).body.items).toHaveLength(0);
  });

  it('deletes a roadmap together with its tasks', async () => {
    const res = await c.delete(`/api/roadmaps/${roadmapId}`);
    expect(res.status).toBe(200);
    expect(await RoadmapTask.countDocuments({ roadmap: roadmapId })).toBe(0);
    expect((await c.get(`/api/roadmaps/${roadmapId}`)).status).toBe(404);
  });
});

describe('profile-driven automation', () => {
  it('raises a skill-gap alert once when the target role changes and respects the automation switch', async () => {
    const { c, user } = await registerUser(h.app);
    await onboard(c, { fullName: 'Auto Mate', skills: [{ name: 'HTML', level: 'beginner' }], targetRole: 'Backend Developer' });
    expect(await Notification.countDocuments({ user: user.id, type: 'skill_gap' })).toBe(1);
    expect(await Suggestion.countDocuments({ user: user.id, type: 'skill_gap' })).toBe(1);
    // identical update -> no duplicates
    await c.put('/api/profile').send({ targetRole: 'Backend Developer' });
    expect(await Notification.countDocuments({ user: user.id, type: 'skill_gap' })).toBe(1);
    // switch automation off, change target -> no new suggestion, but explicit requests still work
    await c.put('/api/settings/preferences').send({ automationEnabled: false });
    await c.put('/api/profile').send({ targetRole: 'DevOps Engineer' });
    expect(await Suggestion.countDocuments({ user: user.id, type: 'skill_gap' })).toBe(1);
    const gen = await c.post('/api/suggestions/generate').send({ type: 'interview_practice' });
    expect(gen.status).toBe(201);
  });

  it('turns off notification categories on request', async () => {
    const { c, user } = await registerUser(h.app);
    await c.put('/api/settings/preferences').send({ notifications: { skillGapAlerts: false } });
    await onboard(c, { fullName: 'Quiet User', skills: [], targetRole: 'Backend Developer' });
    expect(await Notification.countDocuments({ user: user.id, type: 'skill_gap' })).toBe(0);
  });
});

describe('study log', () => {
  it('records manual study time in the user time zone', async () => {
    const { c, user } = await registerUser(h.app);
    await c.put('/api/settings/preferences').send({ timezone: 'Asia/Kolkata' });
    const res = await c.post('/api/progress/log').send({ minutes: 45, skills: ['react'], note: 'Docs reading' });
    expect(res.status).toBe(201);
    const rec = await ProgressRecord.findOne({ user: user.id });
    expect(rec.minutes).toBe(45);
    expect(rec.skills).toContain('React');
    expect((await c.post('/api/progress/log').send({ minutes: 0 })).status).toBe(400);
    expect((await c.put('/api/settings/preferences').send({ timezone: 'Mars/Phobos' })).status).toBe(400);
  });
});
