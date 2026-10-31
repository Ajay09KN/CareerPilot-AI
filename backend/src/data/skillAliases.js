import { ROLES } from './roles.js';

/**
 * Skill-name normalization. Users type "reactjs", "React.js", "node", "mongo db" ...
 * We map those onto the canonical names used by the role catalog so comparisons work.
 */

const stripKey = (s = '') =>
  String(s)
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/#/g, 'sharp')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');

const ALIASES = {
  'JavaScript': ['js', 'ecmascript', 'es6', 'vanillajs', 'vanillajavascript'],
  'TypeScript': ['ts'],
  'React': ['reactjs', 'react.js'],
  'Node.js': ['node', 'nodejs', 'nodejsbackend'],
  'Express.js': ['express', 'expressjs'],
  'MongoDB': ['mongo', 'mongodbatlas', 'mongoose'],
  'PostgreSQL': ['postgres', 'psql', 'postgresql'],
  'SQL': ['mysql', 'sqlite', 'tsql', 'plsql', 'sqlserver', 'databases', 'rdbms'],
  'Git & GitHub': ['git', 'github', 'gitandgithub', 'versioncontrol', 'gitlab'],
  'Tailwind CSS': ['tailwind', 'tailwindcss'],
  'Next.js': ['next', 'nextjs'],
  'REST APIs': ['rest', 'restapi', 'restfulapi', 'restfulapis', 'api', 'apis', 'apidevelopment', 'apidesign'],
  'Responsive Design': ['responsive', 'mediaqueries', 'mobilefirst', 'flexbox', 'cssgrid'],
  'State Management': ['redux', 'reduxtoolkit', 'zustand', 'contextapi', 'mobx', 'riverpod', 'bloc'],
  'Testing': ['unittesting', 'jest', 'vitest', 'testinglibrary', 'cypress', 'playwright', 'mocha', 'tdd'],
  'Data Structures & Algorithms': ['dsa', 'datastructures', 'algorithms', 'datastructuresandalgorithms', 'competitiveprogramming'],
  'Authentication': ['auth', 'jwt', 'oauth', 'authenticationandauthorization', 'authorization', 'sessions'],
  'Deployment': ['deploy', 'hosting', 'vercel', 'netlify', 'heroku', 'render'],
  'Docker': ['containers', 'containerization', 'dockercompose'],
  'Kubernetes': ['k8s', 'kube'],
  'CI/CD': ['cicd', 'continuousintegration', 'githubactions', 'jenkins', 'gitlabci'],
  'Infrastructure as Code': ['iac', 'terraform', 'cloudformation', 'pulumi'],
  'Configuration Management': ['ansible', 'puppet', 'chef'],
  'Monitoring & Logging': ['monitoring', 'logging', 'observability', 'prometheus', 'grafana', 'elk'],
  'Cloud Fundamentals': ['cloud', 'cloudcomputing'],
  'AWS': ['amazonwebservices', 'ec2', 's3'],
  'Azure': ['microsoftazure'],
  'Google Cloud': ['gcp', 'googlecloudplatform'],
  'Linux': ['unix', 'ubuntu', 'linuxcommandline', 'shell'],
  'Bash Scripting': ['bash', 'shellscripting', 'shellscript'],
  'Networking': ['computernetworks', 'tcpip', 'networks'],
  'Security Fundamentals': ['security', 'cybersecurity', 'infosec', 'informationsecurity'],
  'OWASP Top 10': ['owasp', 'websecurity', 'appsec'],
  'Penetration Testing': ['pentest', 'pentesting', 'ethicalhacking'],
  'SIEM & Log Analysis': ['siem', 'splunk', 'loganalysis'],
  'Vulnerability Assessment': ['vulnerabilityscanning', 'nessus'],
  'Identity & Access Management': ['iam', 'accessmanagement'],
  'Cryptography': ['crypto', 'encryption'],
  'Pandas': ['pandasdataframe', 'dataframes'],
  'NumPy': ['numpy', 'numericalpython'],
  'Data Visualization': ['dataviz', 'visualization', 'matplotlib', 'seaborn', 'plotly', 'datavisualisation'],
  'BI Tools': ['powerbi', 'tableau', 'looker', 'bi', 'businessintelligence'],
  'Excel': ['microsoftexcel', 'spreadsheets', 'googlesheets', 'msexcel'],
  'Statistics': ['stats', 'statisticalanalysis', 'descriptivestatistics'],
  'Machine Learning': ['ml', 'supervisedlearning', 'unsupervisedlearning'],
  'Deep Learning': ['dl', 'neuralnetworks', 'cnn', 'rnn'],
  'scikit-learn': ['sklearn', 'scikitlearn'],
  'PyTorch': ['torch'],
  'TensorFlow': ['tf', 'keras'],
  'NLP': ['naturallanguageprocessing', 'textmining'],
  'Computer Vision': ['cv', 'opencv', 'imageprocessing'],
  'LLM Applications': ['llm', 'llms', 'promptengineering', 'generativeai', 'genai', 'langchain', 'rag'],
  'MLOps': ['mlflow', 'modelops'],
  'Model Deployment': ['modelserving', 'mlmodeldeployment'],
  'Big Data Tools': ['spark', 'pyspark', 'hadoop', 'bigdata'],
  'Jupyter': ['jupyternotebook', 'jupyternotebooks', 'colab', 'googlecolab'],
  'Data Cleaning': ['datawrangling', 'datapreprocessing', 'datacleansing', 'datamunging'],
  'Python': ['python3', 'py'],
  'Java': ['corejava', 'java8'],
  'Kotlin': ['kotlinandroid'],
  'Swift': ['swiftui', 'ios', 'iosdevelopment'],
  'Flutter': ['flutterdart'],
  'Android SDK': ['android', 'androiddevelopment', 'androidstudio', 'jetpackcompose'],
  'Mobile UI Design': ['mobileui', 'materialdesign', 'uidesign', 'uiux', 'figma'],
  'Local Storage & Databases': ['sqliteandroid', 'room', 'hive', 'asyncstorage', 'realm'],
  'App Store Deployment': ['playstore', 'appstore', 'appstoredeployment', 'appreleases'],
  'Accessibility': ['a11y', 'wcag', 'webaccessibility'],
  'Web Performance': ['performance', 'webperf', 'lighthouse', 'coreWebVitals'.toLowerCase()],
  'Build Tools': ['vite', 'webpack', 'babel', 'npm', 'bundlers'],
  'System Design': ['systemarchitecture', 'scalability', 'distributedsystems', 'architecture'],
  'Caching': ['redis', 'memcached'],
  'Message Queues': ['rabbitmq', 'kafka', 'queues', 'messagebroker'],
  'Serverless': ['lambda', 'awslambda', 'cloudfunctions', 'faas'],
  'Cloud Security': ['cloudsecurity'],
  'Cost Management': ['finops', 'costoptimization'],
  'Storage & Databases': ['cloudstorage', 'cloudstorageanddatabases', 'dynamodb', 'rds'],
  'Web Servers': ['nginx', 'apache', 'reverseproxy'],
  'Incident Response': ['ir', 'incidenthandling'],
  'Risk Management': ['riskassessment', 'grc', 'compliance'],
  'Digital Forensics': ['forensics', 'dfir'],
  'Windows Administration': ['windowsserver', 'activedirectory', 'powershell'],
  'Push Notifications': ['fcm', 'apns', 'pushnotification'],
  'Firebase': ['firestore', 'firebaseauth'],
  'Feature Engineering': ['featureselection', 'featureextraction'],
  'Model Evaluation': ['crossvalidation', 'modelvalidation', 'metrics'],
  'Experiment Design': ['experimentation', 'hypothesistesting', 'doe'],
  'A/B Testing': ['abtesting', 'abtests', 'splittesting'],
  'Business Understanding': ['domainknowledge', 'businessanalysis', 'businessacumen'],
  'Data Storytelling': ['storytelling', 'reporting', 'dashboards'],
  'Probability': ['probabilitytheory'],
  'Linear Algebra': ['matrices', 'linearalgebramath'],
  'Calculus': ['differentialcalculus', 'multivariatecalculus'],
  'Problem Solving': ['problemsolving', 'criticalthinking', 'logicalthinking', 'analyticalthinking'],
  'Communication': ['communicationskills', 'presentation', 'teamwork', 'collaboration', 'writing'],
  'HTML': ['html5', 'htmlcss'],
  'CSS': ['css3', 'scss', 'sass', 'less'],
  'React Native': ['reactnative', 'expo'],
  'Dart': ['dartlang'],
};

const LOOKUP = new Map();
const CANONICAL = new Map(); // stripKey(canonical) -> canonical

function register(canonical) {
  CANONICAL.set(stripKey(canonical), canonical);
  LOOKUP.set(stripKey(canonical), canonical);
}

for (const role of ROLES) for (const s of role.skills) register(s.name);
for (const name of ['Java', 'Dart', 'Kotlin', 'Swift', 'Firebase', 'Jupyter']) register(name);
for (const [canonical, aliases] of Object.entries(ALIASES)) {
  register(canonical);
  for (const a of aliases) {
    const k = stripKey(a);
    if (!LOOKUP.has(k)) LOOKUP.set(k, canonical);
  }
}

export const ALL_CANONICAL_SKILLS = [...new Set([...CANONICAL.values()])].sort((a, b) => a.localeCompare(b));

const titleCase = (s) =>
  s
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w.length <= 3 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

/** Map any user-typed skill to its canonical name. Unknown skills keep a tidy title-cased name. */
export function normalizeSkill(input) {
  if (!input) return '';
  const raw = String(input).trim();
  if (!raw) return '';
  const key = stripKey(raw);
  if (LOOKUP.has(key)) return LOOKUP.get(key);
  return titleCase(raw).slice(0, 60);
}

export const skillKey = stripKey;

export function isKnownSkill(input) {
  return LOOKUP.has(stripKey(input));
}

/** Suggestions for autocomplete. */
export function suggestSkills(q = '', limit = 12) {
  const needle = stripKey(q);
  if (!needle) return ALL_CANONICAL_SKILLS.slice(0, limit);
  return ALL_CANONICAL_SKILLS.filter((s) => stripKey(s).includes(needle)).slice(0, limit);
}
