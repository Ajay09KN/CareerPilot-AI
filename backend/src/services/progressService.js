import { ProgressRecord, Achievement, RoadmapTask, Roadmap, Project, InterviewSession, SkillGapReport, ResumeAnalysis } from '../models/index.js';
import { dateKey, computeStreaks, addDays, weekStartKey, dateRange } from '../utils/dates.js';
import { getPreferences, notify } from './notificationService.js';

/** Achievement definitions. `check(stats)` receives aggregate counts from gatherCounts(). */
export const ACHIEVEMENTS = [
  { key: 'first_task', title: 'First Step', description: 'Complete your first roadmap task.', icon: 'footprints', check: (s) => s.tasksDone >= 1 },
  { key: 'tasks_10', title: 'Getting Rolling', description: 'Complete 10 roadmap tasks.', icon: 'rocket', check: (s) => s.tasksDone >= 10 },
  { key: 'tasks_50', title: 'Consistent Learner', description: 'Complete 50 roadmap tasks.', icon: 'flame', check: (s) => s.tasksDone >= 50 },
  { key: 'first_roadmap', title: 'Flight Plan Filed', description: 'Generate your first learning roadmap.', icon: 'map', check: (s) => s.roadmaps >= 1 },
  { key: 'streak_3', title: '3-Day Streak', description: 'Learn on 3 days in a row.', icon: 'zap', check: (s) => s.longestStreak >= 3 },
  { key: 'streak_7', title: 'Week Warrior', description: 'Learn on 7 days in a row.', icon: 'zap', check: (s) => s.longestStreak >= 7 },
  { key: 'first_project', title: 'Builder', description: 'Complete your first project.', icon: 'hammer', check: (s) => s.projectsDone >= 1 },
  { key: 'projects_3', title: 'Portfolio Growing', description: 'Complete 3 projects.', icon: 'folder-check', check: (s) => s.projectsDone >= 3 },
  { key: 'first_interview', title: 'Interview Ready-ish', description: 'Answer your first practice interview question.', icon: 'mic', check: (s) => s.interviewAnswers >= 1 },
  { key: 'interview_strong', title: 'Strong Answer', description: 'Score 80+ on a practice interview answer.', icon: 'star', check: (s) => s.bestInterviewScore >= 80 },
  { key: 'skill_gap', title: 'Gap Spotter', description: 'Run a skill gap analysis.', icon: 'radar', check: (s) => s.skillGapReports >= 1 },
  { key: 'resume', title: 'Resume Reviewed', description: 'Analyze your resume.', icon: 'file-text', check: (s) => s.resumes >= 1 },
  { key: 'hours_10', title: '10 Hours In', description: 'Log 10 hours of learning.', icon: 'clock', check: (s) => s.minutes >= 600 },
  { key: 'hours_50', title: '50 Hours In', description: 'Log 50 hours of learning.', icon: 'clock', check: (s) => s.minutes >= 3000 },
  { key: 'roadmap_half', title: 'Halfway There', description: 'Reach 50% on a roadmap.', icon: 'flag', check: (s) => s.bestRoadmapPct >= 50 },
  { key: 'roadmap_done', title: 'Destination Reached', description: 'Complete an entire roadmap.', icon: 'trophy', check: (s) => s.completedRoadmaps >= 1 },
];

export async function tzOf(userId) {
  const prefs = await getPreferences(userId);
  return prefs.timezone || 'UTC';
}

/** Adds activity to today's progress record. */
export async function recordActivity(userId, { minutes = 0, tasks = 0, projects = 0, interviewAnswers = 0, skills = [], note } = {}) {
  const tz = await tzOf(userId);
  const date = dateKey(new Date(), tz);
  const update = {
    $inc: { minutes, tasksCompleted: tasks, projectsCompleted: projects, interviewAnswers },
  };
  if (skills.length) update.$addToSet = { skills: { $each: skills.slice(0, 20) } };
  if (note) update.$push = { notes: { text: note, minutes } };
  // Guard: counters must not go negative when tasks are un-completed.
  const doc = await ProgressRecord.findOneAndUpdate({ user: userId, date }, update, { upsert: true, new: true });
  const fix = {};
  if (doc.minutes < 0) fix.minutes = 0;
  if (doc.tasksCompleted < 0) fix.tasksCompleted = 0;
  if (doc.projectsCompleted < 0) fix.projectsCompleted = 0;
  if (doc.interviewAnswers < 0) fix.interviewAnswers = 0;
  if (Object.keys(fix).length) await ProgressRecord.updateOne({ _id: doc._id }, { $set: fix });
  return doc;
}

export async function gatherCounts(userId) {
  const tz = await tzOf(userId);
  const today = dateKey(new Date(), tz);

  const [records, tasksDone, roadmaps, projectsDone, sessions, skillGapReports, resumes] = await Promise.all([
    ProgressRecord.find({ user: userId }).select('date minutes tasksCompleted projectsCompleted interviewAnswers').lean(),
    RoadmapTask.countDocuments({ user: userId, status: 'done' }),
    Roadmap.find({ user: userId }).select('status stats').lean(),
    Project.countDocuments({ user: userId, status: 'completed' }),
    InterviewSession.find({ user: userId }).select('questions.attempts.score').lean(),
    SkillGapReport.countDocuments({ user: userId }),
    ResumeAnalysis.countDocuments({ user: userId, kind: 'resume' }),
  ]);

  const activeDays = records
    .filter((r) => r.minutes > 0 || r.tasksCompleted > 0 || r.projectsCompleted > 0 || r.interviewAnswers > 0)
    .map((r) => r.date);
  const { current, longest } = computeStreaks(activeDays, today);

  let interviewAnswers = 0;
  let bestInterviewScore = 0;
  for (const s of sessions) {
    for (const q of s.questions || []) {
      for (const a of q.attempts || []) {
        interviewAnswers += 1;
        bestInterviewScore = Math.max(bestInterviewScore, a.score || 0);
      }
    }
  }

  const pct = (r) => (r.stats?.totalTasks ? Math.round((r.stats.doneTasks / r.stats.totalTasks) * 100) : 0);

  return {
    today,
    tz,
    minutes: records.reduce((a, r) => a + (r.minutes || 0), 0),
    tasksDone,
    roadmaps: roadmaps.length,
    completedRoadmaps: roadmaps.filter((r) => r.status === 'completed').length,
    bestRoadmapPct: roadmaps.reduce((m, r) => Math.max(m, pct(r)), 0),
    projectsDone,
    interviewAnswers,
    bestInterviewScore,
    skillGapReports,
    resumes,
    currentStreak: current,
    longestStreak: longest,
    activeDays,
  };
}

/** Awards any newly-unlocked achievements (once each) and notifies the user. Returns new ones. */
export async function evaluateAchievements(userId) {
  const counts = await gatherCounts(userId);
  const earned = new Set((await Achievement.find({ user: userId }).select('key').lean()).map((a) => a.key));
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (earned.has(a.key) || !a.check(counts)) continue;
    try {
      await Achievement.create({ user: userId, key: a.key });
      fresh.push(a);
      await notify(userId, {
        type: 'achievement',
        title: `Achievement unlocked: ${a.title}`,
        message: a.description,
        link: '/app/progress',
        dedupeKey: `achievement:${a.key}`,
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }
  return fresh.map(({ key, title, description, icon }) => ({ key, title, description, icon }));
}

export async function listAchievements(userId) {
  const earned = await Achievement.find({ user: userId }).lean();
  const earnedMap = new Map(earned.map((e) => [e.key, e.earnedAt]));
  return ACHIEVEMENTS.map(({ key, title, description, icon }) => ({
    key,
    title,
    description,
    icon,
    earned: earnedMap.has(key),
    earnedAt: earnedMap.get(key) || null,
  }));
}

/** Study minutes and tasks per day for the last `days` days (zero-filled). */
export async function dailySeries(userId, days = 30) {
  const tz = await tzOf(userId);
  const end = dateKey(new Date(), tz);
  const start = addDays(end, -(days - 1));
  const records = await ProgressRecord.find({ user: userId, date: { $gte: start, $lte: end } }).lean();
  const byDate = new Map(records.map((r) => [r.date, r]));
  return dateRange(start, end).map((d) => {
    const r = byDate.get(d);
    return { date: d, minutes: r?.minutes || 0, hours: Math.round(((r?.minutes || 0) / 60) * 10) / 10, tasks: r?.tasksCompleted || 0 };
  });
}

export async function weeklyGoalStatus(userId) {
  const prefs = await getPreferences(userId);
  const tz = prefs.timezone || 'UTC';
  const today = dateKey(new Date(), tz);
  const weekStart = weekStartKey(today);
  const records = await ProgressRecord.find({ user: userId, date: { $gte: weekStart, $lte: today } }).lean();
  const minutes = records.reduce((a, r) => a + (r.minutes || 0), 0);
  const tasks = records.reduce((a, r) => a + (r.tasksCompleted || 0), 0);
  const hours = Math.round((minutes / 60) * 10) / 10;
  return {
    weekStart,
    hours,
    tasks,
    goalHours: prefs.weeklyGoalHours,
    goalTasks: prefs.weeklyGoalTasks,
    hoursPct: Math.min(100, Math.round((hours / prefs.weeklyGoalHours) * 100)),
    tasksPct: Math.min(100, Math.round((tasks / prefs.weeklyGoalTasks) * 100)),
  };
}

export { addDays };
