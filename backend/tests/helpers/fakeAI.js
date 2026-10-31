import { AIError } from '../../src/services/ai/errors.js';

/**
 * Scripted AI provider for tests ONLY. It is injected with setProvider() and never used by the app at runtime.
 * It returns schema-valid JSON for each prompt type so the real validation / persistence code is exercised.
 */
const J = (o) => JSON.stringify(o);

const careers = () => ({
  summary: 'You have web basics and want to build products.',
  recommendations: [
    {
      role: 'Full-Stack Developer', roleId: 'fullstack', whyItSuits: 'You know JavaScript and like building web apps.', fitLevel: 'strong', interestAlignment: 'high',
      difficulty: 3, estimatedWeeks: { min: 20, max: 32 },
      requiredSkills: { technical: ['React', 'Node.js'], nontechnical: ['Communication'] },
      languagesAndTools: ['JavaScript', 'Git'], prerequisites: ['HTML'],
      learningSequence: [{ stage: 'Beginner', focus: ['HTML'] }, { stage: 'Intermediate', focus: ['React'] }, { stage: 'Advanced', focus: ['Deployment'] }],
      recommendedProjects: [{ title: 'Task Manager', level: 'beginner', summary: 'CRUD app' }],
      preparationTimeline: 'About 6 months (estimate).', resourceKeys: ['mdn-js', 'not-a-real-key'], searchTopics: ['MERN'],
      internshipPrep: ['Build 2 projects'], alternativePaths: [{ role: 'Frontend Developer', reason: 'Similar' }], nextActions: ['Finish JS course'], estimateNote: 'Estimates only.',
    },
    {
      role: 'Frontend Developer', roleId: 'frontend', whyItSuits: 'You enjoy UI work.', fitLevel: 'good', interestAlignment: 'medium', difficulty: 2,
      estimatedWeeks: { min: 16, max: 28 }, requiredSkills: { technical: ['React'], nontechnical: [] }, languagesAndTools: ['CSS'], prerequisites: [],
      learningSequence: [], recommendedProjects: [], preparationTimeline: '', resourceKeys: [], searchTopics: [], internshipPrep: [], alternativePaths: [], nextActions: ['Build a portfolio'], estimateNote: '',
    },
  ],
  disclaimer: 'Guidance only.',
});

const roadmap = (variant) => {
  const t = (title, skills, type = 'learn', hours = 2) => ({ title: `${title}${variant}`, description: `Do ${title}`, type, topic: skills[0], skills, estimatedHours: hours, resourceKeys: ['mdn-js'] });
  return {
    title: `Full-Stack roadmap${variant}`, summary: 'Estimates only.', totalWeeks: 3,
    stages: [
      { name: 'Beginner', objective: 'Basics', weeks: [
        { week: 1, title: 'JS basics', objective: 'Learn JS', modules: [{ title: 'Core JS', objective: 'Syntax', tasks: [t('Variables', ['JavaScript']), t('Functions', ['JavaScript'], 'practice', 1)] }] },
        { week: 2, title: 'Git', objective: 'Version control', modules: [{ title: 'Git', objective: 'Commit', tasks: [t('Git basics', ['Git & GitHub'])] }] },
      ] },
      { name: 'Intermediate', objective: 'Frameworks', weeks: [
        { week: 3, title: 'React', objective: 'Components', modules: [{ title: 'React', objective: 'JSX', tasks: [t('React intro', ['React']), t('React project', ['React'], 'project', 4)] }] },
      ] },
    ],
    milestones: [{ title: 'JS fundamentals done', description: 'Core JS', afterWeek: 1 }, { title: 'First React app', description: '', afterWeek: 3 }],
    adaptationNotes: variant ? 'Adapted' : '',
  };
};

const projects = () => ({
  projects: [1, 2].map((i) => ({
    title: `Project ${i}`, problemStatement: 'Problem', overview: 'Overview', difficulty: i === 1 ? 'beginner' : 'intermediate', technologies: ['React'], skills: ['React'],
    features: ['Auth'], implementationSteps: ['Plan', 'Build'], estimatedHours: 12, advancedFeatures: ['Realtime'], portfolioValue: 'Good', resourceKeys: ['mdn-js'], reason: 'Fits you',
  })),
});

const questions = () => ({
  questions: [
    { type: 'technical', topic: 'JavaScript closures', prompt: 'Explain closures.', hints: ['Scope'], testCases: [], rubric: ['Lexical scope', 'Example'] },
    { type: 'coding', topic: 'Arrays', prompt: 'Reverse an array.', hints: [], testCases: [{ input: '[1,2]', expectedOutput: '[2,1]', note: '' }], rubric: ['Correct'] },
    { type: 'behavioral', topic: 'Teamwork', prompt: 'Tell me about a team project.', hints: [], testCases: [], rubric: ['STAR'] },
  ],
});

export function createFakeAI() {
  const state = { calls: [], failWith: null, scores: [], invalid: false, chatReply: 'Here is some career advice.' };
  const provider = {
    name: 'fake',
    model: 'fake-model',
    async complete({ system, messages }) {
      const prompt = messages[messages.length - 1].content;
      state.calls.push({ system, prompt });
      if (state.failWith) {
        const e = state.failWith;
        state.failWith = null;
        throw e;
      }
      if (state.invalid) return { text: 'definitely not json', truncated: false };
      let out;
      if (/technology career paths|in-depth path/.test(prompt)) out = careers();
      else if (/Create a personalized learning roadmap/.test(prompt)) out = roadmap(/Mode: ADAPT/.test(prompt) ? ' (adapted)' : '');
      else if (/actionable skill improvement plan/.test(prompt)) {
        out = { summary: 'Focus on the basics', priorities: [{ skill: 'React', whyItMatters: 'Core', actions: ['Build'], estimatedHours: 20, resourceKeys: ['mdn-js'], practiceIdea: 'Counter' }], weeklyPlan: [{ week: 1, focus: 'React', tasks: ['Learn'] }], projectIdeas: [{ title: 'Todo', skills: ['React'], level: 'beginner' }], notes: '' };
      } else if (/practical portfolio projects/.test(prompt)) out = projects();
      else if (/Generate practice interview questions/.test(prompt)) out = questions();
      else if (/Evaluate a student's written answer/.test(prompt)) {
        const score = state.scores.length ? state.scores.shift() : 80;
        out = { score, verdict: score >= 60 ? 'good' : 'weak', feedback: 'Feedback text', strengths: ['Clear'], improvements: ['Add example'], improvedAnswer: 'Better answer', conceptExplanation: 'Concept' };
      } else if (/Analyze this resume/.test(prompt)) {
        out = { score: 72, summary: 'Decent resume', extracted: { skills: ['JavaScript'], education: ['BSc'], projects: ['App'], experience: [], certifications: [], keywords: ['react'] }, strengths: ['Clear'], improvements: [{ area: 'Impact', issue: 'No numbers', suggestion: 'Add metrics' }], missingSkills: ['Docker'], projectDescriptionTips: ['Use verbs'], highlightSuggestions: [], missingSections: ['Certifications'], clarityAndStructure: { score: 70, notes: '' }, roleAlignment: { score: 65, notes: '' }, checklist: [{ text: 'Add metrics', priority: 'high' }] };
      } else if (/Review a student's portfolio/.test(prompt)) {
        out = { score: 60, summary: 'OK', sectionsFound: ['Projects'], missingSections: ['About'], projectPresentation: { score: 55, notes: '' }, technologyCoverage: { covered: ['React'], missing: ['Node.js'] }, improvements: ['Add case studies'], skillDemonstrationIdeas: [], limitations: 'Visual design not assessed.' };
      } else if (/Extract structured requirements/.test(prompt)) {
        out = { title: 'Frontend Intern', company: 'Acme', seniority: 'Intern', summary: 'Build UI', mustHave: ['React', 'JavaScript', 'Docker'], niceToHave: ['TypeScript'], responsibilities: ['Build UI'], checklist: [{ text: 'Learn Docker', category: 'learning' }], portfolioSuggestions: ['Dockerize an app'], interviewTopics: ['React hooks'] };
      } else if (/internship preparation checklist/.test(prompt)) out = { summary: 'Prep', items: [{ text: 'Polish resume', category: 'resume' }, { text: 'Build project', category: 'projects' }, { text: 'Practice interviews', category: 'interview' }] };
      else if (/7-day study plan/.test(prompt)) {
        const ids = [...prompt.matchAll(/id=([a-f0-9]{24})/g)].map((m) => m[1]);
        out = { summary: 'Plan', days: [{ day: 'Monday', sessions: [{ taskId: ids[0] || null, title: 'Study', hours: 1.5 }, { taskId: 'ffffffffffffffffffffffff', title: 'Ghost task', hours: 1 }] }], tips: ['Rest'] };
      } else if (/honest progress summary/.test(prompt)) out = { headline: 'Good start', achievements: ['Did things'], currentFocus: 'Keep going', priorities: ['Practice'], encouragement: 'Nice' };
      else if (/CareerPilot Assistant/.test(system)) return { text: state.chatReply, truncated: false };
      else throw new Error(`fakeAI: unrecognised prompt: ${prompt.slice(0, 80)}`);
      return { text: J(out), truncated: false };
    },
  };
  return {
    provider,
    state,
    failNext: (err = new AIError('The AI service is temporarily unavailable. Please try again shortly.', { status: 503, code: 'AI_UNAVAILABLE', retryable: true })) => {
      state.failWith = err;
    },
  };
}
