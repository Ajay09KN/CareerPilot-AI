import mongoose from 'mongoose';
import { Roadmap, RoadmapTask } from '../models/index.js';
import { expandResourceKeys } from './resourceService.js';

const STAGE_ORDER = ['beginner', 'intermediate', 'advanced'];
const stageIndex = (name) => {
  const i = STAGE_ORDER.indexOf(String(name).toLowerCase());
  return i === -1 ? STAGE_ORDER.length : i;
};

const toRef = (r) => ({ key: r.key, title: r.title, url: r.url, source: 'catalog', resource: r.id });

/** Flatten an AI roadmap (stages > weeks > modules > tasks) into RoadmapTask documents. */
export async function flattenAIRoadmap(ai, { userId, roadmapId, weekOffset = 0, orderBase = 0 }) {
  // Resolve every referenced catalog key once.
  const allKeys = new Set();
  for (const st of ai.stages) for (const w of st.weeks) for (const m of w.modules) for (const t of m.tasks) t.resourceKeys.forEach((k) => allKeys.add(k));
  const resolved = new Map();
  if (allKeys.size) {
    const list = await expandResourceKeys([...allKeys], 500);
    for (const r of list) resolved.set(r.key, r);
  }

  const docs = [];
  let order = orderBase;
  const stages = [...ai.stages].sort((a, b) => stageIndex(a.name) - stageIndex(b.name));
  for (const st of stages) {
    const weeks = [...st.weeks].sort((a, b) => a.week - b.week);
    for (const w of weeks) {
      for (const m of w.modules) {
        for (const t of m.tasks) {
          docs.push({
            roadmap: roadmapId,
            user: userId,
            stage: st.name,
            stageOrder: stageIndex(st.name),
            week: w.week + weekOffset,
            weekTitle: w.title,
            moduleTitle: m.title,
            moduleObjective: m.objective,
            topic: t.topic,
            title: t.title,
            description: t.description,
            type: t.type,
            estimatedHours: t.estimatedHours,
            order: order++,
            skills: t.skills,
            resources: t.resourceKeys.map((k) => resolved.get(k)).filter(Boolean).slice(0, 3).map(toRef),
            addedBy: 'ai',
          });
        }
      }
    }
  }
  return { docs, stages };
}

export async function recomputeStats(roadmapId) {
  const rows = await RoadmapTask.aggregate([
    { $match: { roadmap: new mongoose.Types.ObjectId(String(roadmapId)) } },
    {
      $group: {
        _id: null,
        totalTasks: { $sum: 1 },
        doneTasks: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
        totalHours: { $sum: '$estimatedHours' },
        doneHours: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, '$estimatedHours', 0] } },
        maxWeek: { $max: '$week' },
      },
    },
  ]);
  const r = rows[0] || { totalTasks: 0, doneTasks: 0, totalHours: 0, doneHours: 0, maxWeek: 0 };
  const round = (n) => Math.round(n * 10) / 10;
  const stats = { totalTasks: r.totalTasks, doneTasks: r.doneTasks, totalHours: round(r.totalHours), doneHours: round(r.doneHours) };
  await Roadmap.updateOne({ _id: roadmapId }, { $set: { stats, totalWeeks: r.maxWeek || 0 } });
  return { ...stats, totalWeeks: r.maxWeek || 0 };
}

export const percent = (stats) => (stats?.totalTasks ? Math.round((stats.doneTasks / stats.totalTasks) * 100) : 0);

/** Shapes a roadmap for the client, adding derived progress, current position and milestone status. */
export function describeRoadmap(roadmap, tasks) {
  const r = roadmap.toJSON ? roadmap.toJSON() : roadmap;
  const list = tasks.map((t) => (t.toJSON ? t.toJSON() : t));
  const nextTask = list.find((t) => t.status !== 'done') || null;
  const doneByWeek = new Map();
  const totalByWeek = new Map();
  for (const t of list) {
    totalByWeek.set(t.week, (totalByWeek.get(t.week) || 0) + 1);
    if (t.status === 'done') doneByWeek.set(t.week, (doneByWeek.get(t.week) || 0) + 1);
  }
  const milestones = (r.milestones || []).map((m, index) => {
    const upTo = list.filter((t) => t.week <= m.afterWeek);
    const reached = upTo.length > 0 && upTo.every((t) => t.status === 'done');
    return { ...m, index, reached, tasksTotal: upTo.length, tasksDone: upTo.filter((t) => t.status === 'done').length };
  });
  const stages = (r.stages || []).map((s) => {
    const ts = list.filter((t) => t.stage === s.name);
    return { ...s, tasksTotal: ts.length, tasksDone: ts.filter((t) => t.status === 'done').length };
  });
  return {
    ...r,
    progress: { percent: percent(r.stats), ...r.stats },
    currentWeek: nextTask ? nextTask.week : r.totalWeeks,
    currentStage: nextTask ? nextTask.stage : null,
    nextTask,
    nextMilestone: milestones.find((m) => !m.reached) || null,
    milestones,
    stages,
    tasks: list,
  };
}
