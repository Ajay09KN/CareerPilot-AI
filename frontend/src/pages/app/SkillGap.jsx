import { useState } from 'react';
import { Radar, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, ProgressBar, Badge, AIBadge, Ring } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Select } from '../../components/ui/Form';
import { EmptyState, ErrorState, Notice, PageSkeleton } from '../../components/ui/Feedback';
import { ConfirmDialog } from '../../components/ui/Modal';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { ResourceLink } from '../../components/shared/ResourceLink';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, post } from '../../lib/api';
import { longDate, titleCase } from '../../lib/format';

const STATUS = { have: ['success', 'Meets baseline'], improve: ['warning', 'Needs improvement'], missing: ['danger', 'Not yet learned'] };
const PRIORITY = { critical: 'Core', important: 'Important', nice: 'Nice to have' };

export default function SkillGap() {
  useDocumentTitle('Skill Gap Analyzer');
  const toast = useToast();
  const roles = useFetch(() => get('/meta/roles'), []);
  const [roleId, setRoleId] = useState('');
  const gap = useFetch(() => get('/skills/gap', roleId ? { roleId } : undefined), [roleId]);
  const reports = useFetch(() => get('/skills/gap/reports', { limit: 5 }), []);
  const [plan, setPlan] = useState(null);
  const [filter, setFilter] = useState('all');
  const [toDelete, setToDelete] = useState(null);

  const g = gap.data?.gap;
  const [makePlan, { loading: planning, error: planError }] = useAction(async () => {
    const out = await post('/skills/gap/plan', { roleId: g.role.id });
    setPlan(out.report);
    reports.refresh();
    toast.success('Improvement plan created');
  });
  const removeReport = async () => { await del(`/skills/gap/reports/${toDelete.id}`); if (plan?.id === toDelete.id) setPlan(null); setToDelete(null); reports.refresh(); };

  const skills = g ? g.skills.filter((s) => filter === 'all' || s.status === filter) : [];
  const noRole = gap.error?.code === 'ROLE_REQUIRED';

  return (
    <div>
      <PageHeader title="Skill Gap Analyzer" description="Compare your skills with an entry-level baseline for a role. The comparison is calculated instantly, and AI can turn it into an improvement plan." />
      <AIStatusNotice />
      <Card className="mb-6">
        <Field label="Compare against role" hint="Defaults to the target role in your profile.">
          {(p) => (
            <Select {...p} value={roleId} onChange={(e) => { setRoleId(e.target.value); setPlan(null); }}>
              <option value="">My target role</option>
              {(roles.data?.roles || []).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </Select>
          )}
        </Field>
      </Card>

      {gap.loading && <PageSkeleton />}
      {noRole && <EmptyState icon={Radar} title="Choose a target role" description="Pick a role above, or set a target role in your profile, to see your skill gaps." action={<Button to="/app/profile" variant="secondary">Open profile</Button>} />}
      {gap.error && !noRole && <ErrorState error={gap.error} onRetry={gap.reload} />}

      {g && (
        <>
          <div className="grid gap-4 md:grid-cols-[240px_1fr]">
            <Card className="flex flex-col items-center text-center">
              <Ring value={g.coverage} size={120} stroke={11} label="Skill coverage" sub="coverage" />
              <p className="mt-3 font-semibold text-ink">{g.role.title}</p>
              <p className="text-xs text-muted">Weighted by how important each skill is</p>
            </Card>
            <Card>
              <div className="grid grid-cols-3 gap-3 text-center">
                {[['have', g.counts.have], ['improve', g.counts.improve], ['missing', g.counts.missing]].map(([k, v]) => (
                  <button key={k} onClick={() => setFilter(filter === k ? 'all' : k)} className={clsx('rounded-xl border p-3 transition', filter === k ? 'border-primary bg-primary/10' : 'border-line bg-surface-2/40 hover:border-primary/50')}>
                    <span className="block font-display text-2xl font-bold text-ink">{v}</span><span className="text-xs text-muted">{STATUS[k][1]}</span>
                  </button>
                ))}
              </div>
              {g.counts.criticalMissing > 0 && <p className="mt-4 text-sm text-warning">{g.counts.criticalMissing} core skill{g.counts.criticalMissing === 1 ? '' : 's'} still to build.</p>}
              <Notice className="mt-4">{g.note}</Notice>
            </Card>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {skills.map((s) => (
              <Card key={s.name} className="!p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><h3 className="font-semibold text-ink">{s.name}</h3><p className="text-xs text-muted">{s.category} · {PRIORITY[s.priority]} · needs {s.requiredLevel}</p></div>
                  <Badge tone={STATUS[s.status][0]}>{STATUS[s.status][1]}</Badge>
                </div>
                <ProgressBar className="mt-3" size="sm" value={s.progress} tone={STATUS[s.status][0] === 'danger' ? 'danger' : STATUS[s.status][0] === 'warning' ? 'warning' : 'success'} label="Progress to baseline" showValue />
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div><dt className="text-muted">Self-reported</dt><dd className="font-medium text-ink">{s.evidence.selfReported || 'None'}</dd></div>
                  <div><dt className="text-muted">Interview score</dt><dd className="font-medium text-ink">{s.evidence.assessedScore != null ? `${s.evidence.assessedScore} (${s.evidence.assessedAnswers})` : 'Not assessed'}</dd></div>
                  <div><dt className="text-muted">Tasks practised</dt><dd className="font-medium text-ink">{s.evidence.practicedTasks}</dd></div>
                </dl>
                {s.flag && <p className="mt-2 text-xs text-warning">Your interview answers on this topic scored lower than your self-reported level.</p>}
                {s.resources?.length > 0 && <div className="mt-3 grid gap-2">{s.resources.map((r) => <ResourceLink key={r.id} resource={r} compact />)}</div>}
              </Card>
            ))}
          </div>

          <Card className="mt-6">
            <CardHeader icon={Radar} title="AI improvement plan" subtitle="Priorities, actions, time estimates and project ideas for your gaps." action={<AIBadge />} />
            <AIButton onClick={makePlan} loading={planning} disabled={g.counts.have === g.counts.total}>{plan ? 'Create a new plan' : 'Create improvement plan'}</AIButton>
            {g.counts.have === g.counts.total && <p className="mt-2 text-sm text-muted">You already meet the baseline for every skill in this role. Add more skills or try another role.</p>}
            {planError && <ErrorState error={planError} onRetry={makePlan} compact className="mt-4" />}
            {plan && <PlanView report={plan} />}
          </Card>

          {reports.data?.items?.length > 0 && (
            <Card className="mt-6">
              <CardHeader title="Previous plans" />
              <ul className="divide-y divide-line">
                {reports.data.items.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <button className="min-w-0 truncate text-left text-ink hover:text-primary" onClick={() => setPlan(r)}>{r.role} · {longDate(r.createdAt)} · {r.coverage}% coverage</button>
                    <button aria-label="Delete plan" className="text-muted hover:text-danger" onClick={() => setToDelete(r)}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={removeReport} title="Delete this plan?" message="This improvement plan will be permanently deleted." confirmLabel="Delete" />
    </div>
  );
}

function PlanView({ report }) {
  const p = report.plan;
  return (
    <div className="mt-5 space-y-5">
      <p className="text-sm text-ink">{p.summary}</p>
      <div className="space-y-3">
        {p.priorities.map((x, i) => (
          <div key={x.skill} className="rounded-xl border border-line bg-surface-2/40 p-4">
            <div className="flex items-start justify-between gap-2"><h4 className="font-semibold text-ink">{i + 1}. {x.skill}</h4><Badge>About {x.estimatedHours} h</Badge></div>
            {x.whyItMatters && <p className="mt-1 text-sm text-muted">{x.whyItMatters}</p>}
            {x.actions.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-ink">{x.actions.map((a) => <li key={a}>{a}</li>)}</ul>}
            {x.practiceIdea && <p className="mt-2 text-sm text-muted"><span className="font-medium text-ink">Practice idea: </span>{x.practiceIdea}</p>}
            {x.resources?.length > 0 && <div className="mt-3 grid gap-2 sm:grid-cols-2">{x.resources.map((r) => <ResourceLink key={r.id} resource={r} compact />)}</div>}
          </div>
        ))}
      </div>
      {p.weeklyPlan?.length > 0 && <div><h4 className="mb-2 text-sm font-semibold text-ink">Suggested week-by-week focus</h4><ol className="space-y-2">{p.weeklyPlan.map((w) => <li key={w.week} className="rounded-xl border border-line p-3 text-sm"><span className="font-semibold text-ink">Week {w.week}: {w.focus}</span><ul className="mt-1 list-disc pl-5 text-muted">{w.tasks.map((t) => <li key={t}>{t}</li>)}</ul></li>)}</ol></div>}
      {p.projectIdeas?.length > 0 && <div><h4 className="mb-2 text-sm font-semibold text-ink">Project ideas</h4><ul className="grid gap-2 sm:grid-cols-2">{p.projectIdeas.map((x) => <li key={x.title} className="rounded-xl border border-line p-3 text-sm"><span className="font-medium text-ink">{x.title}</span> <Badge>{titleCase(x.level)}</Badge><p className="mt-1 text-xs text-muted">Builds: {x.skills.join(', ')}</p></li>)}</ul></div>}
      {p.notes && <p className="text-xs text-muted">{p.notes}</p>}
    </div>
  );
}
