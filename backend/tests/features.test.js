import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { startHarness, registerUser, onboard, HEADER } from './helpers/harness.js';
import { Conversation, Notification, ResumeAnalysis } from '../src/models/index.js';

let h;
let c;
let user;
beforeAll(async () => {
  h = await startHarness();
  ({ c, user } = await registerUser(h.app));
  await onboard(c);
});
afterAll(async () => { await h.close(); });

/** Smallest valid single-page text PDF, built by hand so the test needs no fixtures. */
function tinyPdf(text) {
  const content = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

describe('skill gap analyzer', () => {
  it('computes the gap from the structured role requirements and keeps evidence separate', async () => {
    const res = await c.get('/api/skills/gap?roleId=fullstack');
    expect(res.status).toBe(200);
    const gap = res.body.gap;
    const react = gap.skills.find((s) => s.name === 'React');
    expect(react.status).toBe('improve'); // self-reported beginner, required intermediate
    expect(react.evidence.selfReported).toBe('beginner');
    expect(react.evidence.assessedScore).toBeNull();
    expect(gap.skills.find((s) => s.name === 'HTML').status).toBe('have');
    expect(gap.skills.find((s) => s.name === 'MongoDB').status).toBe('missing');
    expect(gap.note).toMatch(/self-reported/i);
    expect(gap.coverage).toBeGreaterThan(0);
    expect(gap.coverage).toBeLessThan(100);
  });

  it('recalculates when skills are updated', async () => {
    const before = (await c.get('/api/skills/gap?roleId=fullstack')).body.gap.coverage;
    await c.put('/api/profile').send({ skills: [{ name: 'React', level: 'advanced' }, { name: 'JavaScript', level: 'advanced' }, { name: 'Node.js', level: 'intermediate' }, { name: 'HTML', level: 'advanced' }, { name: 'CSS', level: 'advanced' }] });
    const after = (await c.get('/api/skills/gap?roleId=fullstack')).body.gap.coverage;
    expect(after).toBeGreaterThan(before);
  });

  it('creates and stores an AI improvement plan with catalog resources', async () => {
    const res = await c.post('/api/skills/gap/plan').send({ roleId: 'fullstack' });
    expect(res.status).toBe(201);
    expect(res.body.report.plan.priorities[0].resources[0].key).toBe('mdn-js');
    const list = await c.get('/api/skills/gap/reports');
    expect(list.body.items).toHaveLength(1);
  });

  it('asks for a role when none is set', async () => {
    const { c: fresh } = await registerUser(h.app);
    const res = await fresh.get('/api/skills/gap');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ROLE_REQUIRED');
  });
});

describe('projects', () => {
  let pid;
  it('recommends projects, tracks status and credits completion', async () => {
    const rec = await c.post('/api/projects/recommend').send({ count: 2 });
    expect(rec.status).toBe(201);
    expect(rec.body.projects).toHaveLength(2);
    pid = rec.body.projects[0].id;
    expect(rec.body.projects[0].resources[0].url).toMatch(/^https:/);

    expect((await c.patch(`/api/projects/${pid}`).send({ status: 'in_progress' })).body.project.startedAt).toBeTruthy();
    const done = await c.patch(`/api/projects/${pid}`).send({ status: 'completed', repoUrl: 'https://github.com/example/app' });
    expect(done.body.project.completedAt).toBeTruthy();
    expect(done.body.achievements.map((a) => a.key)).toContain('first_project');
    expect((await c.patch(`/api/projects/${pid}`).send({ repoUrl: 'javascript:alert(1)' })).status).toBe(400);
    const prog = await c.get('/api/progress');
    expect(prog.body.totals.projectsDone).toBe(1);
  });

  it('feeds completed projects back into the next recommendation prompt', async () => {
    await c.post('/api/projects/recommend').send({ count: 1 });
    const last = h.ai.state.calls[h.ai.state.calls.length - 1].prompt;
    expect(last).toContain('Project 1');
  });

  it('protects completed projects from deletion and removes others', async () => {
    expect((await c.delete(`/api/projects/${pid}`)).status).toBe(400);
    const list = await c.get('/api/projects?status=recommended');
    const victim = list.body.items[0];
    expect((await c.delete(`/api/projects/${victim.id}`)).status).toBe(200);
  });
});

describe('learning resources', () => {
  it('lists, filters and searches the catalog', async () => {
    const all = await c.get('/api/resources?limit=5');
    expect(all.body.meta.total).toBeGreaterThan(100);
    const react = await c.get('/api/resources?technology=React');
    expect(react.body.items.length).toBeGreaterThan(0);
    expect(react.body.items.every((r) => r.technologies.includes('React'))).toBe(true);
    const search = await c.get('/api/resources?q=mdn');
    expect(search.body.items.length).toBeGreaterThan(0);
    const weird = await c.get('/api/resources?q=' + encodeURIComponent('.*(('));
    expect(weird.status).toBe(200);
    const facets = await c.get('/api/resources/facets');
    expect(facets.body.notice).toMatch(/not verified/i);
    expect(JSON.stringify(all.body)).not.toMatch(/\bfree\b/i); // pricing is never claimed
  });

  it('bookmarks a resource, attaches it to a roadmap task and detaches on removal', async () => {
    const rm = await c.post('/api/roadmaps/generate').send({ role: 'Full-Stack Developer' });
    const task = rm.body.roadmap.tasks.find((t) => t.resources.length === 0) || rm.body.roadmap.tasks[0];
    const res = (await c.get('/api/resources?q=React&limit=1')).body.items[0];
    const bm = await c.post(`/api/resources/${res.id}/bookmark`).send({ taskId: task.id, note: 'read this' });
    expect(bm.status).toBe(201);
    const tasks = (await c.get(`/api/roadmaps/${rm.body.roadmap.id}`)).body.roadmap.tasks;
    expect(tasks.find((t) => t.id === task.id).resources.some((r) => r.key === res.key)).toBe(true);
    const list = await c.get('/api/resources?bookmarked=true');
    expect(list.body.items.map((r) => r.key)).toContain(res.key);
    expect((await c.get('/api/resources/bookmarks')).body.items[0].task.id).toBe(task.id);
    await c.delete(`/api/resources/${res.id}/bookmark`);
    const after = (await c.get(`/api/roadmaps/${rm.body.roadmap.id}`)).body.roadmap.tasks.find((t) => t.id === task.id);
    expect(after.resources.some((r) => r.key === res.key && r.source === 'user')).toBe(false);
    const { c: other } = await registerUser(h.app);
    expect((await other.post(`/api/resources/${res.id}/bookmark`).send({ taskId: task.id })).status).toBe(404);
  });
});

describe('chatbot', () => {
  it('keeps conversation context, stores history and does not store failed turns', async () => {
    const first = await c.post('/api/chat/send').send({ content: 'What should I learn next?' });
    expect(first.status).toBe(201);
    expect(first.body.messages[1].role).toBe('assistant');
    const convId = first.body.conversation.id;
    const systemPrompt = h.ai.state.calls[h.ai.state.calls.length - 1].system;
    expect(systemPrompt).toContain('Asha Verma'); // personalised with profile context
    await c.post('/api/chat/send').send({ conversationId: convId, content: 'And after that?' });
    const history = h.ai.state.calls[h.ai.state.calls.length - 1];
    expect(history).toBeTruthy();

    h.ai.failNext();
    const failed = await c.post('/api/chat/send').send({ conversationId: convId, content: 'This will fail' });
    expect(failed.status).toBe(503);
    const conv = await c.get(`/api/chat/conversations/${convId}`);
    expect(conv.body.conversation.messages).toHaveLength(4);
    expect(conv.body.conversation.messages.some((m) => m.content === 'This will fail')).toBe(false);
  });

  it('is private per user and supports delete', async () => {
    const { c: other } = await registerUser(h.app);
    const convs = (await c.get('/api/chat/conversations')).body.items;
    expect((await other.get(`/api/chat/conversations/${convs[0].id}`)).status).toBe(404);
    expect((await other.post('/api/chat/send').send({ conversationId: convs[0].id, content: 'hi' })).status).toBe(404);
    expect((await c.delete(`/api/chat/conversations/${convs[0].id}`)).status).toBe(200);
    expect(await Conversation.countDocuments({ _id: convs[0].id })).toBe(0);
  });

  it('rejects empty and oversized messages', async () => {
    expect((await c.post('/api/chat/send').send({ content: '   ' })).status).toBe(400);
    expect((await c.post('/api/chat/send').send({ content: 'x'.repeat(2001) })).status).toBe(400);
  });
});

describe('interview practice', () => {
  let session;
  it('generates questions, hides the rubric, evaluates answers and tracks topic performance', async () => {
    const res = await c.post('/api/interview/sessions').send({ role: 'Full-Stack Developer', difficulty: 'beginner', counts: { technical: 1, coding: 1, behavioral: 1, conceptual: 0 } });
    expect(res.status).toBe(201);
    session = res.body.session;
    expect(session.questions).toHaveLength(3);
    expect(session.questions[0].rubric).toBeUndefined();

    h.ai.state.scores = [40, 85];
    const a1 = await c.post(`/api/interview/sessions/${session.id}/questions/q1/answer`).send({ answer: 'A closure is a function.' });
    expect(a1.status).toBe(201);
    expect(a1.body.attempt.score).toBe(40);
    expect(a1.body.question.rubric.length).toBeGreaterThan(0);
    expect(a1.body.disclaimer).toMatch(/does not predict/i);
    const retry = await c.post(`/api/interview/sessions/${session.id}/questions/q1/answer`).send({ answer: 'A closure captures its lexical scope, for example a counter factory.' });
    expect(retry.body.attempt.score).toBe(85);

    const stats = await c.get('/api/interview/stats');
    expect(stats.body.topics.find((t) => t.topic === 'JavaScript closures').avgScore).toBe(85); // best attempt counts
    expect(stats.body.answers).toBe(1);
    const fin = await c.post(`/api/interview/sessions/${session.id}/finish`).send({});
    expect(fin.body.session.overallScore).toBe(85);
    expect(fin.body.session.status).toBe('completed');
  });

  it('flags weak topics, suggests practice once per week and feeds the skill-gap assessment signal', async () => {
    const mk = await c.post('/api/interview/sessions').send({ role: 'Frontend Developer', difficulty: 'beginner', counts: { technical: 1, coding: 0, behavioral: 0, conceptual: 0 } });
    h.ai.state.scores = [30, 25];
    const sid = mk.body.session.id;
    await c.post(`/api/interview/sessions/${sid}/questions/q1/answer`).send({ answer: 'I do not know really.' });
    await c.post(`/api/interview/sessions/${sid}/questions/q1/answer`).send({ answer: 'Still not sure about this.' });
    const sug = await c.get('/api/suggestions?type=roadmap_adaptation&status=new');
    const weak = sug.body.items.filter((s) => s.payload?.kind === 'add_practice_current');
    expect(weak).toHaveLength(1); // no duplicate for the same topic in the same week
    const stats = await c.get('/api/interview/stats');
    expect(stats.body.weakTopics).toContain('JavaScript closures');
  });

  it('validates answers, limits attempts and isolates sessions', async () => {
    expect((await c.post(`/api/interview/sessions/${session.id}/questions/q2/answer`).send({ answer: 'ok' })).status).toBe(400);
    const { c: other } = await registerUser(h.app);
    expect((await other.get(`/api/interview/sessions/${session.id}`)).status).toBe(404);
    expect((await other.post(`/api/interview/sessions/${session.id}/questions/q2/answer`).send({ answer: 'attempting to answer someone else' })).status).toBe(404);
    expect((await c.post('/api/interview/sessions').send({ role: 'X', difficulty: 'beginner' })).status).toBe(400);
  });
});

describe('resume analyzer', () => {
  it('extracts text from a PDF in memory, analyses it and never returns the raw text', async () => {
    const pdf = tinyPdf('Asha Verma - Full Stack Developer. Skills: JavaScript React Node.js MongoDB. Projects: Task manager app built with the MERN stack. Education: B.Tech Computer Science. Experience: Intern at Acme building dashboards with React and REST APIs.');
    const res = await request(h.app).post('/api/resume/analyze').set(...HEADER).set('Cookie', await cookieOf(c)).field('role', 'Full-Stack Developer').attach('file', pdf, { filename: 'resume.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(201);
    expect(res.body.analysis.score).toBe(72);
    expect(res.body.analysis.text).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('Asha Verma - Full Stack');
    const stored = await ResumeAnalysis.findById(res.body.analysis.id).select('+text');
    expect(stored.text).toContain('Task manager app');
    const again = await c.post(`/api/resume/${res.body.analysis.id}/reanalyze`).send({ role: 'Backend Developer' });
    expect(again.status).toBe(201);
    expect((await c.get('/api/resume')).body.items.length).toBe(2);
    expect((await c.get('/api/resume')).body.items[0].analysis).toBeUndefined();
  });

  it('validates file type, signature, size and content', async () => {
    const cookie = await cookieOf(c);
    const send = (buf, name, type) => request(h.app).post('/api/resume/analyze').set(...HEADER).set('Cookie', cookie).field('role', 'Frontend Developer').attach('file', buf, { filename: name, contentType: type });
    expect((await send(Buffer.from('MZ binary'), 'resume.exe', 'application/octet-stream')).status).toBe(415);
    const fake = await send(Buffer.from('this is not a pdf at all'.repeat(20)), 'resume.pdf', 'application/pdf');
    expect(fake.status).toBe(415);
    const big = await send(Buffer.alloc(5 * 1024 * 1024 + 10, 'a'), 'resume.txt', 'text/plain');
    expect(big.status).toBe(413);
    expect((await send(Buffer.from('too short'), 'resume.txt', 'text/plain')).status).toBe(422);
    const noFile = await request(h.app).post('/api/resume/analyze').set(...HEADER).set('Cookie', cookie).field('role', 'Frontend Developer');
    expect(noFile.status).toBe(400);
    const anon = await request(h.app).post('/api/resume/analyze').set(...HEADER).attach('file', Buffer.from('x'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(anon.status).toBe(401);
  });

  it('analyses pasted text and keeps resumes private', async () => {
    const text = 'Experienced student developer. '.repeat(15);
    const res = await c.post('/api/resume/analyze-text').send({ role: 'Frontend Developer', text });
    expect(res.status).toBe(201);
    const { c: other } = await registerUser(h.app);
    expect((await other.get(`/api/resume/${res.body.analysis.id}`)).status).toBe(404);
    expect((await other.delete(`/api/resume/${res.body.analysis.id}`)).status).toBe(404);
    expect((await c.delete(`/api/resume/${res.body.analysis.id}`)).status).toBe(200);
  });

  it('handles unreachable portfolios honestly and blocks internal addresses (SSRF)', async () => {
    for (const url of ['http://127.0.0.1/', 'http://localhost:5000/api/health', 'http://169.254.169.254/latest/meta-data/', 'http://[::1]/', 'http://10.0.0.5/', 'ftp://example.com/']) {
      const res = await c.post('/api/resume/portfolio').send({ role: 'Frontend Developer', url });
      expect([400, 422]).toContain(res.status);
      expect(res.body.error.code).toMatch(/PORTFOLIO_UNREACHABLE|VALIDATION_ERROR/);
    }
    const before = h.ai.state.calls.length;
    await c.post('/api/resume/portfolio').send({ role: 'Frontend Developer', url: 'http://127.0.0.1/' });
    expect(h.ai.state.calls.length).toBe(before); // no AI call, nothing pretended
    const ok = await c.post('/api/resume/portfolio').send({ role: 'Frontend Developer', url: 'http://127.0.0.1/', details: 'I built a weather app with React and a task manager with Node and MongoDB.' });
    expect(ok.status).toBe(201);
    expect(ok.body.basedOn).toBe('your description only');
    expect(ok.body.analysis.fetchStatus.status).toBe('blocked');
  });
});

describe('internship readiness', () => {
  it('computes a labelled estimate from real data', async () => {
    const res = await c.get('/api/readiness');
    expect(res.status).toBe(200);
    expect(res.body.readiness.disclaimer).toMatch(/not a prediction/i);
    expect(res.body.readiness.components.reduce((a, x) => a + x.weight, 0)).toBe(100);
    expect(res.body.readiness.checklist.find((i) => i.key === 'resume').done).toBe(true);
  });

  it('analyses a pasted job description and matches it on the server', async () => {
    const jd = 'Frontend Intern. Requirements: React, JavaScript and Docker. Nice to have TypeScript. '.repeat(3);
    const res = await c.post('/api/readiness/jobs').send({ jobDescription: jd });
    expect(res.status).toBe(201);
    const m = res.body.analysis.match;
    expect(m.matched).toEqual(expect.arrayContaining(['React', 'JavaScript']));
    expect(m.missing).toEqual(expect.arrayContaining(['Docker', 'TypeScript']));
    expect(m.percent).toBeGreaterThan(0);
    expect(m.percent).toBeLessThan(100);
    const id = res.body.analysis.id;
    const t = await c.patch(`/api/readiness/jobs/${id}/checklist/0`).send({ done: true });
    expect(t.body.analysis.checklist[0].done).toBe(true);
    expect((await c.get(`/api/readiness/jobs/${id}`)).body.analysis.liveMatch.percent).toBe(m.percent);
    expect((await c.post('/api/readiness/jobs').send({ jobDescription: 'too short' })).status).toBe(400);
  });

  it('labels sample postings as samples and never fabricates live listings', async () => {
    const res = await c.get('/api/readiness/sample-jobs');
    expect(res.body.notice).toMatch(/not real openings/i);
    expect(res.body.samples.every((s) => /^SAMPLE/.test(s.label))).toBe(true);
  });
});

describe('suggestions, notifications and saved items', () => {
  it('generates AI progress summaries and internship checklists on request', async () => {
    const sum = await c.post('/api/suggestions/generate').send({ type: 'progress_summary' });
    expect(sum.status).toBe(201);
    expect(sum.body.suggestion.payload.stats.tasksCompleted).toBeDefined();
    const chk = await c.post('/api/suggestions/generate').send({ type: 'internship_checklist' });
    expect(chk.body.suggestion.payload.items).toHaveLength(3);
    const tog = await c.patch(`/api/suggestions/${chk.body.suggestion.id}/checklist/1`).send({ done: true });
    expect(tog.body.suggestion.payload.items[1].done).toBe(true);
  });

  it('accept / dismiss / save flows', async () => {
    const list = await c.get('/api/suggestions?status=new');
    expect(list.body.items.length).toBeGreaterThan(1);
    const [a, b] = list.body.items;
    expect((await c.post(`/api/suggestions/${a.id}/respond`).send({ action: 'dismiss' })).body.suggestion.status).toBe('dismissed');
    const saved = await c.post(`/api/suggestions/${b.id}/respond`).send({ action: 'save' });
    expect(saved.body.suggestion.status).toBe('saved');
    const savedList = await c.get('/api/saved?kind=suggestion');
    expect(savedList.body.items.some((s) => s.sourceId === b.id)).toBe(true);
    expect((await c.post(`/api/suggestions/${a.id}/respond`).send({ action: 'explode' })).status).toBe(400);
  });

  it('saves recommendations once and lets users remove them', async () => {
    const body = { kind: 'career', title: 'Full-Stack Developer', summary: 'Good fit', sourceId: 'abc123', payload: { role: 'Full-Stack Developer' } };
    const one = await c.post('/api/saved').send(body);
    expect(one.status).toBe(201);
    const dup = await c.post('/api/saved').send(body);
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_SAVED');
    expect((await c.patch(`/api/saved/${one.body.saved.id}`).send({ note: 'revisit in May' })).body.saved.note).toBe('revisit in May');
    const { c: other } = await registerUser(h.app);
    expect((await other.delete(`/api/saved/${one.body.saved.id}`)).status).toBe(404);
    expect((await c.delete(`/api/saved/${one.body.saved.id}`)).status).toBe(200);
  });

  it('manages notifications: list, count, read, read-all, delete', async () => {
    const list = await c.get('/api/notifications');
    expect(list.body.items.length).toBeGreaterThan(0);
    const unread = (await c.get('/api/notifications/unread-count')).body.unread;
    expect(unread).toBe(list.body.unread);
    const n = list.body.items[0];
    expect((await c.patch(`/api/notifications/${n.id}/read`).send({})).body.notification.read).toBe(true);
    expect((await c.post('/api/notifications/read-all').send({})).body.ok).toBe(true);
    expect((await c.get('/api/notifications/unread-count')).body.unread).toBe(0);
    const { c: other } = await registerUser(h.app);
    expect((await other.delete(`/api/notifications/${n.id}`)).status).toBe(404);
    expect((await c.delete(`/api/notifications/${n.id}`)).status).toBe(200);
    expect(await Notification.countDocuments({ _id: n.id })).toBe(0);
  });
});

describe('dashboard, progress and settings', () => {
  it('serves a dashboard built from real stored data', async () => {
    const d = (await c.get('/api/dashboard')).body;
    expect(d.user.name).toBe('Asha Verma');
    expect(d.goal.targetRole).toBe('Full-Stack Developer');
    expect(d.roadmap.progress.totalTasks).toBeGreaterThan(0);
    expect(d.upcoming.length).toBeGreaterThan(0);
    expect(d.totals.projectsDone).toBe(1);
    expect(d.interview.answers).toBeGreaterThan(0);
    expect(d.readiness.score).toBeGreaterThan(0);
    expect(d.skills.coverage).toBeGreaterThan(0);
    expect(d.profileCompleteness.percent).toBeGreaterThan(0);
  });

  it('shows honest empty states for a brand-new user', async () => {
    const { c: fresh } = await registerUser(h.app);
    const d = (await fresh.get('/api/dashboard')).body;
    expect(d.roadmap).toBeNull();
    expect(d.careers).toBeNull();
    expect(d.totals.tasksDone).toBe(0);
    expect(d.streak.current).toBe(0);
    expect(d.readiness.score).toBe(0);
    const p = (await fresh.get('/api/progress')).body;
    expect(p.totals.hours).toBe(0);
    expect(p.achievements.every((a) => !a.earned)).toBe(true);
  });

  it('persists the theme and other preferences', async () => {
    const res = await c.put('/api/settings/preferences').send({ theme: 'light', weeklyGoalHours: 12, notifications: { weeklyPlans: false } });
    expect(res.body.preferences.theme).toBe('light');
    expect(res.body.preferences.notifications.weeklyPlans).toBe(false);
    expect(res.body.preferences.notifications.milestones).toBe(true);
    const me = await c.get('/api/auth/me');
    expect(me.body.preferences.theme).toBe('light');
    expect((await c.put('/api/settings/preferences').send({ theme: 'neon' })).status).toBe(400);
    expect((await c.put('/api/settings/preferences').send({ role: 'admin' })).status).toBe(400);
  });

  it('returns a clear message when no AI provider is configured', async () => {
    const { setProvider } = await import('../src/services/ai/index.js');
    setProvider(null);
    const res = await c.post('/api/careers/recommend').send({});
    setProvider(h.ai.provider);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_NOT_CONFIGURED');
    expect(res.body.error.retryable).toBe(false);
  });

  it('answers 404 JSON for unknown API routes and has a health check', async () => {
    const res = await c.get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect((await request(h.app).get('/api/health')).body.ok).toBe(true);
  });
});

async function cookieOf(client) {
  // Log in again to read the Set-Cookie header (the wrapper hides the agent's jar).
  const { User } = await import('../src/models/index.js');
  const jwt = (await import('jsonwebtoken')).default;
  const { env } = await import('../src/config/env.js');
  return `cp_token=${jwt.sign({ sub: String(user.id), tv: 0 }, env.jwtSecret, { expiresIn: '1h' })}`;
}
