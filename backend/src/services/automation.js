import { createHash } from 'node:crypto';
import { Roadmap, RoadmapTask, Suggestion, StudentProfile } from '../models/index.js';
import { notify, createSuggestion } from './notificationService.js';
import { recomputeStats, percent } from './roadmapService.js';
import { evaluateAchievements, recordActivity } from './progressService.js';
import { computeGap, gapNeeds, practicedSkillCounts } from './skillGapService.js';
import { topicPerformance, weakTopicsFrom } from './interviewStats.js';
import { resourcesForSkill } from './resourceService.js';
import { ROLE_BY_ID } from '../data/roles.js';
import { dateKey, weekStartKey } from '../utils/dates.js';

/**
 * Event-driven guidance. Everything here is triggered by a concrete event (task completed, profile changed,
 * struggle reported, interview answer scored). Each suggestion/notification carries a dedupeKey so the same
 * event never produces duplicates, and createSuggestion() respects the user's "automation" setting.
 * These automations are deterministic (no AI call); AI-written plans/summaries are explicit user requests.
 */

const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);

/* ----------------------------- task completion ----------------------------- */

export async function onTaskCompleted(userId, task, roadmapId) {
  const roadmap = await Roadmap.findOne({ _id: roadmapId, user: userId });
  if (!roadmap) return { achievements: [] };
  const stats = await recomputeStats(roadmapId);

  // Whole roadmap finished
  if (stats.totalTasks > 0 && stats.doneTasks === stats.totalTasks && roadmap.status !== 'completed') {
    roadmap.status = 'completed';
    roadmap.completedAt = new Date();
    await roadmap.save();
    await notify(userId, {
      type: 'milestone',
      title: 'Roadmap complete!',
      message: `You finished every task in "${roadmap.title}". Review your skill gaps and start preparing for internships.`,
      link: '/app/readiness',
      dedupeKey: `roadmap-complete:${roadmap._id}`,
    });
  }

  // Milestones reached (all tasks up to afterWeek are done)
  const tasks = await RoadmapTask.find({ roadmap: roadmapId }).select('week status title type order skills').sort({ order: 1 }).lean();
  for (let i = 0; i < (roadmap.milestones || []).length; i += 1) {
    const m = roadmap.milestones[i];
    const upTo = tasks.filter((t) => t.week <= m.afterWeek);
    if (!upTo.length || !upTo.every((t) => t.status === 'done')) continue;

    await notify(userId, {
      type: 'milestone',
      title: `Milestone reached: ${m.title}`,
      message: m.description || `You completed everything through week ${m.afterWeek}.`,
      link: `/app/roadmap/${roadmap._id}`,
      dedupeKey: `milestone:${roadmap._id}:${i}`,
    });

    const next = tasks.find((t) => t.status !== 'done');
    if (next) {
      await createSuggestion(userId, {
        type: 'next_step',
        title: `Next up: ${next.title}`,
        body: `You reached "${m.title}". The next task on your roadmap is "${next.title}" (week ${next.week}).`,
        payload: { roadmapId: String(roadmap._id), taskId: String(next._id) },
        dedupeKey: `next:${roadmap._id}:${i}`,
      });
    }

    // A good moment for a hands-on project.
    await createSuggestion(userId, {
      type: 'project',
      title: 'Time to build something',
      body: `You have finished "${m.title}". Apply what you learned with a project - generate tailored project ideas.`,
      payload: { action: 'generate_projects', roadmapId: String(roadmap._id) },
      dedupeKey: `project:${roadmap._id}:${i}`,
    });
  }

  const achievements = await evaluateAchievements(userId);
  return { achievements, stats };
}

/** Called when the user marks a task done / undone. Handles the activity log and follow-up automation. */
export async function applyTaskStatusChange(userId, task, nextStatus, minutesInput) {
  const wasDone = task.status === 'done';
  const nowDone = nextStatus === 'done';
  const out = { achievements: [] };

  if (!wasDone && nowDone) {
    const minutes = Number.isFinite(minutesInput) ? minutesInput : Math.round((task.estimatedHours || 1) * 60);
    task.minutesSpent = minutes;
    task.completedAt = new Date();
    task.status = 'done';
    await task.save();
    await recordActivity(userId, { minutes, tasks: 1, skills: task.skills });
    Object.assign(out, await onTaskCompleted(userId, task, task.roadmap));
  } else if (wasDone && !nowDone) {
    const minutes = task.minutesSpent || 0;
    task.status = nextStatus;
    task.completedAt = undefined;
    task.minutesSpent = 0;
    await task.save();
    await recordActivity(userId, { minutes: -minutes, tasks: -1 });
    const roadmap = await Roadmap.findOne({ _id: task.roadmap, user: userId });
    await recomputeStats(task.roadmap);
    if (roadmap?.status === 'completed') {
      roadmap.status = 'active';
      roadmap.completedAt = undefined;
      await roadmap.save();
    }
  } else {
    task.status = nextStatus;
    await task.save();
  }
  return out;
}

/* -------------------------------- struggles -------------------------------- */

export async function onStruggle(userId, task, note) {
  task.struggleCount = (task.struggleCount || 0) + 1;
  if (note) task.struggleNotes.push({ note });
  await task.save();

  if (task.struggleCount < 2) return { suggestion: null, count: task.struggleCount };
  const suggestion = await createSuggestion(
    userId,
    {
      type: 'roadmap_adaptation',
      title: `Add extra practice for ${task.topic || task.title}`,
      body: `You marked "${task.title}" as difficult ${task.struggleCount} times. Adding a short consolidation task before moving on usually helps more than pushing ahead.`,
      payload: { kind: 'add_practice', taskId: String(task._id), roadmapId: String(task.roadmap), topic: task.topic || task.title, skills: task.skills },
      dedupeKey: `struggle:${task._id}:${task.struggleCount >= 3 ? 3 : 2}`,
    },
    { force: false }
  );
  return { suggestion, count: task.struggleCount };
}

/** Inserts a consolidation task right after `afterTask` (used when the student accepts an adaptation). */
export async function addPracticeTaskAfter(userId, afterTask, { topic, skills }) {
  const next = await RoadmapTask.findOne({ roadmap: afterTask.roadmap, order: { $gt: afterTask.order } }).sort({ order: 1 }).select('order').lean();
  const order = next ? (afterTask.order + next.order) / 2 : afterTask.order + 1;
  const first = skills?.[0];
  const resources = first ? await resourcesForSkill(first, 2) : [];
  const task = await RoadmapTask.create({
    roadmap: afterTask.roadmap,
    user: userId,
    stage: afterTask.stage,
    stageOrder: afterTask.stageOrder,
    week: afterTask.week,
    weekTitle: afterTask.weekTitle,
    moduleTitle: afterTask.moduleTitle,
    topic,
    title: `Extra practice: ${topic}`,
    description: `Re-read the fundamentals of ${topic}, then rebuild two small exercises from scratch without looking at a solution. Write down what is still unclear.`,
    type: 'practice',
    estimatedHours: 2,
    order,
    skills: skills || [],
    resources: resources.map((r) => ({ key: r.key, title: r.title, url: r.url, source: 'catalog', resource: r.id })),
    addedBy: 'adaptation',
  });
  await recomputeStats(afterTask.roadmap);
  return task;
}

/* ------------------------------ profile changes ------------------------------ */

export async function onProfileUpdated(userId, before, after) {
  if (!after) return;
  const roleId = after.targetRoleId;
  const roleChanged = before?.targetRoleId !== roleId;
  const skillsKey = (p) => (p?.skills || []).map((s) => `${s.name}:${s.level}`).sort().join('|');
  const skillsChanged = skillsKey(before) !== skillsKey(after);

  if (roleId && ROLE_BY_ID[roleId] && (roleChanged || skillsChanged)) {
    const [topics, practiced] = await Promise.all([topicPerformance(userId), practicedSkillCounts(userId)]);
    const gap = computeGap({ profile: after, roleId, topics, practiced });
    const critical = gapNeeds(gap).filter((s) => s.priority === 'critical');
    if (critical.length) {
      const names = critical.slice(0, 5).map((s) => s.name);
      const key = hash(`${roleId}:${names.join(',')}`);
      await notify(userId, {
        type: 'skill_gap',
        title: `Skill gap alert for ${gap.role.title}`,
        message: `Key skills still missing or weak: ${names.join(', ')}${critical.length > 5 ? ` +${critical.length - 5} more` : ''}.`,
        link: '/app/skills',
        dedupeKey: `gap:${roleId}:${key}`,
      });
      await createSuggestion(userId, {
        type: 'skill_gap',
        title: `Focus on ${names.slice(0, 3).join(', ')}`,
        body: `For ${gap.role.title}, these critical skills are not yet at the expected level (self-reported): ${names.join(', ')}. Generate an improvement plan to close them.`,
        payload: { roleId, skills: names },
        dedupeKey: `gap:${roleId}:${key}`,
      });
    }
  }

  // Study time changed noticeably while a roadmap is active -> suggest adapting the plan.
  const oldH = before?.studyHoursPerWeek;
  const newH = after.studyHoursPerWeek;
  if (oldH && newH && Math.abs(newH - oldH) / oldH >= 0.3) {
    const rm = await Roadmap.findOne({ user: userId, status: 'active' }).sort({ updatedAt: -1 }).select('title').lean();
    if (rm) {
      await createSuggestion(userId, {
        type: 'roadmap_adaptation',
        title: 'Adjust your roadmap to your new study time',
        body: `Your weekly study time changed from ${oldH}h to ${newH}h. Adapt "${rm.title}" so the schedule stays realistic. Completed work is kept.`,
        payload: { kind: 'regenerate', roadmapId: String(rm._id), notes: `Study time changed from ${oldH} to ${newH} hours per week.` },
        dedupeKey: `hours:${rm._id}:${newH}`,
      });
      await notify(userId, {
        type: 'roadmap',
        title: 'Study time changed',
        message: 'Consider adapting your roadmap to your new weekly availability.',
        link: `/app/roadmap/${rm._id}`,
        dedupeKey: `hours:${rm._id}:${newH}`,
      });
    }
  }
}

/* ------------------------------- interview events ------------------------------- */

export async function onInterviewScored(userId, { topic, score }) {
  await recordActivity(userId, { interviewAnswers: 1, minutes: 0 });
  const topics = await topicPerformance(userId);
  const t = topics.find((x) => x.topic.toLowerCase() === String(topic).toLowerCase());
  if (t && t.avgScore < 60) {
    const week = weekStartKey(dateKey(new Date()));
    await createSuggestion(userId, {
      type: 'roadmap_adaptation',
      title: `Strengthen: ${t.topic}`,
      body: `Your practice answers on "${t.topic}" average ${t.avgScore}/100. Add focused practice on this topic before moving on to more advanced material.`,
      payload: { kind: 'add_practice_current', topic: t.topic },
      dedupeKey: `weak:${hash(t.topic.toLowerCase())}:${week}`,
    });
  }
  await evaluateAchievements(userId);
  return t || null;
}

/** Adds an extra practice task at the student's current position in their active roadmap. */
export async function addPracticeAtCurrent(userId, topic) {
  const rm = await Roadmap.findOne({ user: userId, status: 'active' }).sort({ updatedAt: -1 });
  if (!rm) return null;
  const firstTodo = await RoadmapTask.findOne({ roadmap: rm._id, status: { $ne: 'done' } }).sort({ order: 1 });
  if (!firstTodo) return null;
  const prev = await RoadmapTask.findOne({ roadmap: rm._id, order: { $lt: firstTodo.order } }).sort({ order: -1 }).lean();
  const anchor = prev || { ...firstTodo.toObject(), order: firstTodo.order - 1 };
  const t = await addPracticeTaskAfter(userId, anchor, { topic, skills: [] });
  return { task: t, roadmapId: String(rm._id) };
}

/* ------------------------------- suggestion helpers ------------------------------- */

export async function interviewPracticeSuggestion(userId, profile) {
  const roleId = profile?.targetRoleId;
  const role = ROLE_BY_ID[roleId];
  const topics = await topicPerformance(userId);
  const weak = weakTopicsFrom(topics);
  const base = role ? role.skills.filter((s) => s.priority === 'critical').slice(0, 5).map((s) => s.name) : [];
  const list = [...new Set([...weak, ...base])].slice(0, 6);
  if (!list.length) return null;
  return createSuggestion(
    userId,
    {
      type: 'interview_practice',
      title: `Practice interview topics${role ? ` for ${role.title}` : ''}`,
      body: weak.length
        ? `Start with your weaker topics (${weak.slice(0, 3).join(', ')}), then cover: ${base.slice(0, 3).join(', ')}.`
        : `Suggested topics based on your target role: ${list.join(', ')}.`,
      payload: { topics: list, roleId: roleId || null },
      dedupeKey: `practice:${hash(list.join(','))}:${weekStartKey(dateKey(new Date()))}`,
    },
    { force: true }
  );
}

export async function getProfileLite(userId) {
  return StudentProfile.findOne({ user: userId }).lean();
}

export { percent };
