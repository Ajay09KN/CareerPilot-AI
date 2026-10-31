import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout, Server, Layers, BarChart3, FlaskConical, Brain, Infinity as InfinityIcon, Cloud, ShieldCheck, Smartphone, Compass, Clock, Gauge } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Spinner, ErrorState } from '../ui/Feedback';
import { Badge } from '../ui/Display';
import { useFetch } from '../../hooks/useFetch';
import { get } from '../../lib/api';

const ICONS = { layout: Layout, server: Server, layers: Layers, 'bar-chart': BarChart3, flask: FlaskConical, brain: Brain, infinity: InfinityIcon, cloud: Cloud, shield: ShieldCheck, smartphone: Smartphone };
export const roleIcon = (name) => ICONS[name] || Compass;

// Used only if the API is unreachable (e.g. landing page viewed while the backend is offline).
const FALLBACK = [
  ['frontend', 'Frontend Developer', 'layout', 'Builds the interactive, accessible interfaces people use in the browser.'],
  ['backend', 'Backend Developer', 'server', 'Designs the servers, APIs and databases behind applications.'],
  ['fullstack', 'Full-Stack Developer', 'layers', 'Works across the interface, the server and the database.'],
  ['data-analyst', 'Data Analyst', 'bar-chart', 'Turns raw data into insight with queries, statistics and visualisation.'],
  ['data-scientist', 'Data Scientist', 'flask', 'Uses statistics and machine learning to model and predict.'],
  ['ml-engineer', 'AI/ML Engineer', 'brain', 'Builds, trains and deploys machine-learning systems.'],
  ['devops', 'DevOps Engineer', 'infinity', 'Automates building, testing, deploying and running software.'],
  ['cloud', 'Cloud Engineer', 'cloud', 'Designs and operates infrastructure on cloud platforms.'],
  ['cybersecurity', 'Cybersecurity Analyst', 'shield', 'Protects systems and data by finding and fixing weaknesses.'],
  ['mobile', 'Mobile App Developer', 'smartphone', 'Builds apps for phones and tablets.'],
].map(([id, title, icon, summary]) => ({ id, title, icon, summary }));

const PRIORITY_TONE = { critical: 'danger', important: 'warning', nice: 'neutral' };
const PRIORITY_LABEL = { critical: 'Core', important: 'Important', nice: 'Nice to have' };

export function CareerPaths() {
  const { data, loading } = useFetch(() => get('/meta/roles'), []);
  const [selected, setSelected] = useState(null);
  const roles = data?.roles?.length ? data.roles : FALLBACK;

  return (
    <section id="career-paths" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-ink sm:text-4xl">Ten career paths to explore</h2>
          <p className="mt-3 text-muted">Select a path to see what the role involves and which skills it typically asks for at entry level.</p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {roles.map((r) => {
            const Icon = roleIcon(r.icon);
            return (
              <button key={r.id} type="button" onClick={() => setSelected(r)} className="card group p-5 text-left transition hover:-translate-y-1 hover:border-primary/60 hover:shadow-glow">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-gradient text-white"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-4 text-base font-semibold text-ink">{r.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-muted">{r.summary}</p>
                <span className="mt-3 inline-block text-xs font-semibold text-primary group-hover:underline">View details</span>
              </button>
            );
          })}
        </div>
        {loading && <p className="mt-4 text-center text-xs text-muted" aria-live="polite">Loading…</p>}
      </div>
      <RoleModal role={selected} onClose={() => setSelected(null)} />
    </section>
  );
}

function RoleModal({ role, onClose }) {
  const { data, loading, error, reload } = useFetch(() => get(`/meta/roles/${role.id}`), [role?.id], { enabled: !!role });
  const detail = data?.role;
  const Icon = roleIcon(role?.icon);
  return (
    <Modal open={!!role} onClose={onClose} size="lg" title={role?.title} footer={<><Button variant="ghost" onClick={onClose}>Close</Button><Button to="/signup">Build my roadmap for this path</Button></>}>
      {role && (
        <div>
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-gradient text-white"><Icon className="h-5 w-5" /></span>
            <p className="text-sm text-muted">{role.summary}</p>
          </div>
          {loading && <div className="grid place-items-center py-10"><Spinner /></div>}
          {error && <ErrorState error={error} onRetry={reload} compact className="mt-4" />}
          {detail && (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-line bg-surface-2/50 p-3"><span className="flex items-center gap-1.5 text-xs text-muted"><Clock className="h-3.5 w-3.5" />Typical learning time</span><span className="mt-1 block font-semibold text-ink">{detail.typicalWeeks.min} to {detail.typicalWeeks.max} weeks</span><span className="text-xs text-muted">An estimate for a beginner studying part-time.</span></div>
                <div className="rounded-xl border border-line bg-surface-2/50 p-3"><span className="flex items-center gap-1.5 text-xs text-muted"><Gauge className="h-3.5 w-3.5" />Difficulty</span><span className="mt-1 block font-semibold text-ink">{detail.difficulty} / 5</span></div>
              </div>
              <h3 className="mb-2 mt-5 text-sm font-semibold text-ink">Typical entry-level skills</h3>
              <ul className="flex flex-wrap gap-2">
                {detail.skills.map((s) => <li key={s.name}><Badge tone={PRIORITY_TONE[s.priority]}>{s.name}<span className="sr-only"> ({PRIORITY_LABEL[s.priority]})</span></Badge></li>)}
              </ul>
              <p className="mt-3 text-xs text-muted">Red marks core skills, amber important ones, grey nice-to-haves. This is a general baseline, not the requirements of any specific employer.</p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export { Link };
