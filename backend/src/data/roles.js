/**
 * Structured career-role catalog.
 *
 * Each skill row: [name, category, priority, difficulty(1-5)]
 *  - priority: 'critical' | 'important' | 'nice'
 *  - category: Language | Framework | Tool | Concept | Practice | Soft skill
 *
 * These requirements are a curated, general baseline for ENTRY-LEVEL roles.
 * They are not verified against any specific employer's job description.
 */

const row = ([name, category, priority, difficulty]) => ({ name, category, priority, difficulty });

/** Skills every role needs; appended automatically to each role. */
export const COMMON_SKILLS = [
  ['Problem Solving', 'Soft skill', 'critical', 2],
  ['Communication', 'Soft skill', 'important', 2],
];

const roleDefs = [
  {
    id: 'frontend',
    title: 'Frontend Developer',
    icon: 'layout',
    summary: 'Builds the interactive, accessible interfaces people use in the browser.',
    difficulty: 3,
    typicalWeeks: { min: 20, max: 36 },
    skills: [
      ['HTML', 'Language', 'critical', 1],
      ['CSS', 'Language', 'critical', 2],
      ['JavaScript', 'Language', 'critical', 3],
      ['React', 'Framework', 'critical', 3],
      ['Responsive Design', 'Practice', 'critical', 2],
      ['Git & GitHub', 'Tool', 'critical', 2],
      ['TypeScript', 'Language', 'important', 3],
      ['Tailwind CSS', 'Framework', 'important', 2],
      ['REST APIs', 'Concept', 'important', 2],
      ['Accessibility', 'Practice', 'important', 3],
      ['State Management', 'Concept', 'important', 3],
      ['Testing', 'Practice', 'important', 3],
      ['Web Performance', 'Practice', 'nice', 4],
      ['Next.js', 'Framework', 'nice', 3],
      ['Build Tools', 'Tool', 'nice', 2],
      ['Data Structures & Algorithms', 'Concept', 'nice', 3],
    ],
  },
  {
    id: 'backend',
    title: 'Backend Developer',
    icon: 'server',
    summary: 'Designs APIs, databases and server-side logic that power applications.',
    difficulty: 3,
    typicalWeeks: { min: 24, max: 40 },
    skills: [
      ['JavaScript', 'Language', 'critical', 3],
      ['Node.js', 'Framework', 'critical', 3],
      ['Express.js', 'Framework', 'critical', 2],
      ['REST APIs', 'Concept', 'critical', 2],
      ['SQL', 'Language', 'critical', 3],
      ['Authentication', 'Concept', 'critical', 3],
      ['Git & GitHub', 'Tool', 'critical', 2],
      ['MongoDB', 'Tool', 'important', 3],
      ['PostgreSQL', 'Tool', 'important', 3],
      ['Data Structures & Algorithms', 'Concept', 'important', 3],
      ['Docker', 'Tool', 'important', 3],
      ['Testing', 'Practice', 'important', 3],
      ['Deployment', 'Practice', 'important', 3],
      ['Security Fundamentals', 'Concept', 'important', 3],
      ['System Design', 'Concept', 'nice', 4],
      ['Caching', 'Concept', 'nice', 4],
      ['Message Queues', 'Concept', 'nice', 4],
      ['Python', 'Language', 'nice', 2],
    ],
  },
  {
    id: 'fullstack',
    title: 'Full-Stack Developer',
    icon: 'layers',
    summary: 'Works across the browser, server and database to ship complete features.',
    difficulty: 4,
    typicalWeeks: { min: 32, max: 52 },
    skills: [
      ['HTML', 'Language', 'critical', 1],
      ['CSS', 'Language', 'critical', 2],
      ['JavaScript', 'Language', 'critical', 3],
      ['React', 'Framework', 'critical', 3],
      ['Node.js', 'Framework', 'critical', 3],
      ['Express.js', 'Framework', 'critical', 2],
      ['REST APIs', 'Concept', 'critical', 2],
      ['MongoDB', 'Tool', 'critical', 3],
      ['Authentication', 'Concept', 'critical', 3],
      ['Git & GitHub', 'Tool', 'critical', 2],
      ['Deployment', 'Practice', 'critical', 3],
      ['SQL', 'Language', 'important', 3],
      ['Responsive Design', 'Practice', 'important', 2],
      ['Testing', 'Practice', 'important', 3],
      ['Data Structures & Algorithms', 'Concept', 'important', 3],
      ['TypeScript', 'Language', 'nice', 3],
      ['Docker', 'Tool', 'nice', 3],
      ['System Design', 'Concept', 'nice', 4],
    ],
  },
  {
    id: 'data-analyst',
    title: 'Data Analyst',
    icon: 'bar-chart',
    summary: 'Turns raw data into clear insights that guide business decisions.',
    difficulty: 2,
    typicalWeeks: { min: 16, max: 30 },
    skills: [
      ['Excel', 'Tool', 'critical', 1],
      ['SQL', 'Language', 'critical', 2],
      ['Statistics', 'Concept', 'critical', 3],
      ['Data Cleaning', 'Practice', 'critical', 2],
      ['Data Visualization', 'Practice', 'critical', 2],
      ['Python', 'Language', 'important', 2],
      ['Pandas', 'Framework', 'important', 3],
      ['BI Tools', 'Tool', 'important', 2],
      ['Probability', 'Concept', 'important', 3],
      ['Data Storytelling', 'Soft skill', 'important', 2],
      ['Business Understanding', 'Soft skill', 'important', 2],
      ['NumPy', 'Framework', 'nice', 2],
      ['A/B Testing', 'Concept', 'nice', 3],
      ['Git & GitHub', 'Tool', 'nice', 2],
    ],
  },
  {
    id: 'data-scientist',
    title: 'Data Scientist',
    icon: 'flask',
    summary: 'Uses statistics and machine learning to model data and answer hard questions.',
    difficulty: 4,
    typicalWeeks: { min: 36, max: 60 },
    skills: [
      ['Python', 'Language', 'critical', 2],
      ['Statistics', 'Concept', 'critical', 3],
      ['Pandas', 'Framework', 'critical', 3],
      ['NumPy', 'Framework', 'critical', 2],
      ['SQL', 'Language', 'critical', 2],
      ['Data Cleaning', 'Practice', 'critical', 2],
      ['Machine Learning', 'Concept', 'critical', 4],
      ['scikit-learn', 'Framework', 'critical', 3],
      ['Model Evaluation', 'Concept', 'critical', 3],
      ['Probability', 'Concept', 'important', 3],
      ['Linear Algebra', 'Concept', 'important', 3],
      ['Data Visualization', 'Practice', 'important', 2],
      ['Feature Engineering', 'Practice', 'important', 4],
      ['Experiment Design', 'Concept', 'important', 4],
      ['Jupyter', 'Tool', 'important', 1],
      ['Git & GitHub', 'Tool', 'important', 2],
      ['Deep Learning', 'Concept', 'nice', 4],
      ['Big Data Tools', 'Tool', 'nice', 4],
    ],
  },
  {
    id: 'ml-engineer',
    title: 'AI/ML Engineer',
    icon: 'brain',
    summary: 'Builds, trains and deploys machine learning and AI systems.',
    difficulty: 5,
    typicalWeeks: { min: 40, max: 70 },
    skills: [
      ['Python', 'Language', 'critical', 2],
      ['Machine Learning', 'Concept', 'critical', 4],
      ['Deep Learning', 'Concept', 'critical', 4],
      ['PyTorch', 'Framework', 'critical', 4],
      ['Linear Algebra', 'Concept', 'critical', 3],
      ['NumPy', 'Framework', 'critical', 2],
      ['Calculus', 'Concept', 'important', 3],
      ['Probability', 'Concept', 'important', 3],
      ['Statistics', 'Concept', 'important', 3],
      ['Pandas', 'Framework', 'important', 3],
      ['scikit-learn', 'Framework', 'important', 3],
      ['Data Structures & Algorithms', 'Concept', 'important', 3],
      ['MLOps', 'Practice', 'important', 4],
      ['Model Deployment', 'Practice', 'important', 4],
      ['Docker', 'Tool', 'important', 3],
      ['Git & GitHub', 'Tool', 'important', 2],
      ['SQL', 'Language', 'important', 2],
      ['TensorFlow', 'Framework', 'nice', 4],
      ['NLP', 'Concept', 'nice', 4],
      ['Computer Vision', 'Concept', 'nice', 4],
      ['LLM Applications', 'Practice', 'nice', 4],
      ['Cloud Fundamentals', 'Concept', 'nice', 3],
    ],
  },
  {
    id: 'devops',
    title: 'DevOps Engineer',
    icon: 'infinity',
    summary: 'Automates build, release and infrastructure so software ships reliably.',
    difficulty: 4,
    typicalWeeks: { min: 30, max: 52 },
    skills: [
      ['Linux', 'Tool', 'critical', 2],
      ['Bash Scripting', 'Language', 'critical', 2],
      ['Git & GitHub', 'Tool', 'critical', 2],
      ['Networking', 'Concept', 'critical', 3],
      ['Docker', 'Tool', 'critical', 3],
      ['CI/CD', 'Practice', 'critical', 3],
      ['Cloud Fundamentals', 'Concept', 'critical', 3],
      ['Kubernetes', 'Tool', 'important', 4],
      ['Infrastructure as Code', 'Practice', 'important', 4],
      ['Monitoring & Logging', 'Practice', 'important', 3],
      ['Python', 'Language', 'important', 2],
      ['Security Fundamentals', 'Concept', 'important', 3],
      ['Configuration Management', 'Tool', 'nice', 3],
      ['Web Servers', 'Tool', 'nice', 2],
    ],
  },
  {
    id: 'cloud',
    title: 'Cloud Engineer',
    icon: 'cloud',
    summary: 'Designs, deploys and operates secure, scalable systems on cloud platforms.',
    difficulty: 4,
    typicalWeeks: { min: 28, max: 48 },
    skills: [
      ['Cloud Fundamentals', 'Concept', 'critical', 2],
      ['AWS', 'Tool', 'critical', 3],
      ['Linux', 'Tool', 'critical', 2],
      ['Networking', 'Concept', 'critical', 3],
      ['Identity & Access Management', 'Concept', 'critical', 3],
      ['Storage & Databases', 'Concept', 'important', 3],
      ['Infrastructure as Code', 'Practice', 'important', 4],
      ['Docker', 'Tool', 'important', 3],
      ['Serverless', 'Concept', 'important', 3],
      ['Cloud Security', 'Practice', 'important', 3],
      ['Monitoring & Logging', 'Practice', 'important', 3],
      ['CI/CD', 'Practice', 'important', 3],
      ['Python', 'Language', 'important', 2],
      ['Bash Scripting', 'Language', 'important', 2],
      ['Kubernetes', 'Tool', 'nice', 4],
      ['Cost Management', 'Practice', 'nice', 3],
      ['Azure', 'Tool', 'nice', 3],
      ['Google Cloud', 'Tool', 'nice', 3],
    ],
  },
  {
    id: 'cybersecurity',
    title: 'Cybersecurity Analyst',
    icon: 'shield',
    summary: 'Detects, investigates and prevents threats to systems, data and networks.',
    difficulty: 4,
    typicalWeeks: { min: 30, max: 52 },
    skills: [
      ['Networking', 'Concept', 'critical', 3],
      ['Linux', 'Tool', 'critical', 2],
      ['Security Fundamentals', 'Concept', 'critical', 2],
      ['OWASP Top 10', 'Concept', 'critical', 3],
      ['Vulnerability Assessment', 'Practice', 'critical', 3],
      ['Cryptography', 'Concept', 'important', 3],
      ['Python', 'Language', 'important', 2],
      ['Bash Scripting', 'Language', 'important', 2],
      ['SIEM & Log Analysis', 'Practice', 'important', 3],
      ['Incident Response', 'Practice', 'important', 3],
      ['Identity & Access Management', 'Concept', 'important', 3],
      ['Risk Management', 'Concept', 'important', 3],
      ['Penetration Testing', 'Practice', 'important', 4],
      ['Windows Administration', 'Tool', 'nice', 3],
      ['Cloud Security', 'Practice', 'nice', 4],
      ['Digital Forensics', 'Practice', 'nice', 4],
    ],
  },
  {
    id: 'mobile',
    title: 'Mobile App Developer',
    icon: 'smartphone',
    summary: 'Creates native and cross-platform apps for phones and tablets.',
    difficulty: 3,
    typicalWeeks: { min: 24, max: 44 },
    skills: [
      ['Mobile UI Design', 'Practice', 'critical', 2],
      ['REST APIs', 'Concept', 'critical', 2],
      ['Git & GitHub', 'Tool', 'critical', 2],
      ['Flutter', 'Framework', 'important', 3],
      ['Dart', 'Language', 'important', 2],
      ['React Native', 'Framework', 'important', 3],
      ['JavaScript', 'Language', 'important', 3],
      ['Kotlin', 'Language', 'important', 3],
      ['Android SDK', 'Framework', 'important', 3],
      ['State Management', 'Concept', 'important', 3],
      ['Local Storage & Databases', 'Concept', 'important', 3],
      ['App Store Deployment', 'Practice', 'important', 3],
      ['Testing', 'Practice', 'important', 3],
      ['Data Structures & Algorithms', 'Concept', 'important', 3],
      ['Swift', 'Language', 'nice', 3],
      ['Firebase', 'Tool', 'nice', 2],
      ['Push Notifications', 'Concept', 'nice', 3],
    ],
  },
];

export const ROLES = roleDefs.map((r) => {
  const have = new Set(r.skills.map((s) => s[0]));
  const skills = [...r.skills, ...COMMON_SKILLS.filter((s) => !have.has(s[0]))].map(row);
  return { ...r, skills };
});

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((r) => [r.id, r]));

/** Resolve a role by id or by (fuzzy) title. Returns undefined if nothing sensible matches. */
export function findRole(input) {
  if (!input) return undefined;
  const q = String(input).trim().toLowerCase();
  if (ROLE_BY_ID[q]) return ROLE_BY_ID[q];
  const byTitle = ROLES.find((r) => r.title.toLowerCase() === q);
  if (byTitle) return byTitle;
  const compact = q.replace(/[^a-z]/g, '');
  const loose = ROLES.find((r) => {
    const t = r.title.toLowerCase().replace(/[^a-z]/g, '');
    return t === compact || t.includes(compact) || (compact.length > 4 && compact.includes(t));
  });
  if (loose) return loose;
  const keywords = {
    'ml-engineer': ['machinelearning', 'mlengineer', 'aiengineer', 'aiml', 'artificialintelligence'],
    'data-scientist': ['datascien'],
    'data-analyst': ['dataanalys', 'businessanalyst', 'bianalyst'],
    fullstack: ['fullstack', 'mern', 'webdeveloper'],
    frontend: ['frontend', 'uideveloper', 'reactdeveloper'],
    backend: ['backend', 'apideveloper', 'nodedeveloper'],
    devops: ['devops', 'sre', 'sitereliability'],
    cloud: ['cloud', 'aws', 'azure'],
    cybersecurity: ['security', 'cyber', 'infosec', 'pentest'],
    mobile: ['mobile', 'android', 'ios', 'flutter', 'reactnative'],
  };
  for (const [id, keys] of Object.entries(keywords)) {
    if (keys.some((k) => compact.includes(k))) return ROLE_BY_ID[id];
  }
  return undefined;
}

export const PRIORITY_WEIGHT = { critical: 3, important: 2, nice: 1 };
/** Level scale used everywhere: 0 none, 1 beginner, 2 intermediate, 3 advanced. */
export const LEVEL_VALUE = { beginner: 1, intermediate: 2, advanced: 3 };
export const REQUIRED_LEVEL = { critical: 2, important: 2, nice: 1 };
