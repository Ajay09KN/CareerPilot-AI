import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BriefcaseBusiness, Check, ClipboardList, FileSearch, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, Badge, AIBadge, Ring, ProgressBar } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Select, Textarea } from '../../components/ui/Form';
import { ErrorState, Notice, PageSkeleton, SkeletonCards } from '../../components/ui/Feedback';
import { ConfirmDialog } from '../../components/ui/Modal';
import { SuggestionCard } from '../../components/shared/SuggestionCard';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, patch, post } from '../../lib/api';
import { longDate, titleCase } from '../../lib/format';

const scoreTone = (n) => (n >= 75 ? 'success' : n >= 50 ? 'primary' : n >= 30 ? 'warning' : 'danger');

export default function Readiness() {
  useDocumentTitle('Internship Readiness');
  const toast = useToast();
  const roles = useFetch(() => get('/meta/roles'), []);
  const [roleId, setRoleId] = useState('');
  const overview = useFetch(() => get('/readiness', roleId ? { roleId } : undefined), [roleId]);
  const samples = useFetch(() => get('/readiness/sample-jobs'), []);
  const jobs = useFetch(() => get('/readiness/jobs', { limit: 8 }), []);
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [checklist, setChecklist] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const r = overview.data?.readiness;
  const [analyse, { loading, error, reset }] = useAction(async () => {
    const out = await post('/readiness/jobs', { jobDescription: text.trim(), ...(roleId ? { roleId } : {}) });
    setResult({ ...out.analysis, liveMatch: out.analysis.match, note: out.note });
    jobs.refresh();
  });
  const [makeChecklist, { loading: building, error: buildError }] = useAction(async () => {
    const out = await post('/suggestions/generate', { type: 'internship_checklist' });
    setChecklist(out.suggestion);
  });
  const open = async (id) => { try { const { analysis } = await get(`/readiness/jobs/${id}`); setResult(analysis); } catch (e) { toast.error(parseError(e).message); } };
  const toggle = async (i) => {
    const done = !result.checklist[i].done;
    setResult((x) => ({ ...x, checklist: x.checklist.map((c, j) => (j === i ? { ...c, done } : c)) }));
    try { await patch(`/readiness/jobs/${result.id}/checklist/${i}`, { done }); } catch { toast.error('Could not save that change'); open(result.id); }
  };
  const remove = async () => { try { await del(`/readiness/jobs/${toDelete.id}`); if (result?.id === toDelete.id) setResult(null); jobs.refresh(); } catch (e) { toast.error(parseError(e).message); } setToDelete(null); };

  return (
    <div>
      <PageHeader title="Internship and Job Readiness" description="See how prepared you are for an entry-level role, and compare your skills with a real job description you paste in." />
      <AIStatusNotice />
      <Card className="mb-6"><Field label="Role to assess" hint="Defaults to your target role.">{(p) => <Select {...p} value={roleId} onChange={(e) => setRoleId(e.target.value)}><option value="">My target role</option>{(roles.data?.roles || []).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</Select>}</Field></Card>

      {overview.loading && <PageSkeleton />}
      {overview.error && <ErrorState error={overview.error} onRetry={overview.reload} />}
      {r && !r.role && <Notice tone="warn" className="mb-6">Choose a target role in your <Link className="font-semibold underline" to="/app/profile">profile</Link> (or above) to calculate readiness.</Notice>}
      {r && r.role && (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <Card className="flex flex-col items-center text-center">
            <Ring value={r.score} size={140} stroke={12} label="Readiness score" sub="readiness" />
            <Badge tone={scoreTone(r.score)} className="mt-3">{r.label}</Badge>
            <p className="mt-2 text-sm font-medium text-ink">{r.role.title}</p>
            <p className="mt-3 text-xs text-muted">{r.disclaimer}</p>
          </Card>
          <div className="space-y-6">
            <Card>
              <CardHeader icon={BriefcaseBusiness} title="How the score is calculated" subtitle="A transparent weighted average of what you have done in the app." />
              <ul className="space-y-3">{r.components.map((c) => <li key={c.key}><ProgressBar value={c.value} tone={scoreTone(c.value)} label={`${c.label} (weight ${c.weight}%)`} showValue /><p className="mt-0.5 text-xs text-muted">{c.basis}</p></li>)}</ul>
            </Card>
            <Card>
              <CardHeader icon={ClipboardList} title="Readiness checklist" />
              <ul className="space-y-2">{r.checklist.map((c) => <li key={c.key} className="flex items-center gap-3 text-sm"><span className={clsx('grid h-5 w-5 shrink-0 place-items-center rounded-full border', c.done ? 'border-success bg-success text-white' : 'border-line')}>{c.done && <Check className="h-3 w-3" />}</span><span className={c.done ? 'text-muted line-through' : 'text-ink'}>{c.text}</span>{!c.done && <Link to={c.link} className="ml-auto text-xs font-medium text-primary hover:underline">Go</Link>}</li>)}</ul>
              <div className="mt-4 border-t border-line pt-4">
                <AIButton variant="secondary" size="sm" loading={building} onClick={makeChecklist}>Create a personalised preparation checklist</AIButton>
                {buildError && <ErrorState error={buildError} onRetry={makeChecklist} compact className="mt-3" />}
                {checklist && <div className="mt-4"><SuggestionCard suggestion={checklist} /></div>}
              </div>
            </Card>
          </div>
        </div>
      )}

      <Card className="mt-6">
        <CardHeader icon={FileSearch} title="Analyse a job description" subtitle="Paste a real posting. We extract the requirements and compare them with your self-reported skills." action={<AIBadge />} />
        <Notice className="mb-4">CareerPilot AI does not list or search for jobs. {samples.data?.notice}</Notice>
        {samples.data?.samples?.length > 0 && <div className="mb-3 flex flex-wrap gap-2"><span className="py-1.5 text-xs text-muted">Try a sample:</span>{samples.data.samples.map((s) => <button key={s.id} onClick={() => { setText(s.text); if (s.roleId) setRoleId(s.roleId); reset(); }} className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs text-muted transition hover:border-primary/60 hover:text-ink">{s.label}</button>)}</div>}
        <Field label="Job description">{(p) => <Textarea {...p} rows={8} maxLength={12000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the full job description, including requirements…" />}</Field>
        {error && <ErrorState error={error} onRetry={analyse} compact className="mt-3" />}
        <AIButton className="mt-3" loading={loading} loadingText="Analysing…" disabled={text.trim().length < 80} onClick={analyse}>Analyse job description</AIButton>
        {text.trim().length > 0 && text.trim().length < 80 && <span className="ml-3 text-xs text-muted">Paste at least 80 characters.</span>}
      </Card>

      {result && <JobResult a={result} onToggle={toggle} />}

      <Card className="mt-6">
        <CardHeader title="Saved analyses" />
        {jobs.loading && <SkeletonCards count={2} className="h-12" />}
        {jobs.data?.items.length === 0 && <p className="text-sm text-muted">Analyses you run will appear here.</p>}
        <ul className="divide-y divide-line">{(jobs.data?.items || []).map((j) => <li key={j.id} className="flex items-center gap-3 py-3 text-sm"><button className="min-w-0 flex-1 text-left" onClick={() => open(j.id)}><span className="block truncate font-medium text-ink hover:text-primary">{j.title || 'Untitled posting'}{j.company ? ` · ${j.company}` : ''}</span><span className="text-xs text-muted">{longDate(j.createdAt)}</span></button><Badge tone={scoreTone(j.match.percent)}>{j.match.percent}% match</Badge><button aria-label="Delete analysis" className="text-muted hover:text-danger" onClick={() => setToDelete(j)}><Trash2 className="h-4 w-4" /></button></li>)}</ul>
      </Card>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this analysis?" message="It will be permanently deleted." confirmLabel="Delete" />
    </div>
  );
}

function JobResult({ a, onToggle }) {
  const m = a.liveMatch || a.match;
  const list = (title, items, tone) => items?.length ? <div><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4><div className="flex flex-wrap gap-1.5">{items.map((x) => <Badge key={x} tone={tone}>{x}</Badge>)}</div></div> : null;
  const bullets = (title, items) => items?.length ? <div><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4><ul className="list-disc space-y-1 pl-5 text-sm text-ink">{items.map((x) => <li key={x}>{x}</li>)}</ul></div> : null;
  return (
    <Card className="mt-6">
      <CardHeader title={a.title || 'Job description analysis'} subtitle={[a.company, a.extracted?.seniority].filter(Boolean).join(' · ')} />
      <div className="flex flex-wrap items-center gap-6"><Ring value={m.percent} size={96} label="Skill match" sub="match" /><p className="min-w-[200px] flex-1 text-sm text-ink">{a.summary}</p></div>
      <Notice className="mt-4">{a.note || 'The match compares your self-reported skills with the requirements. It does not predict whether you would be selected. It updates as you add skills to your profile.'}</Notice>
      <div className="mt-5 grid gap-6 md:grid-cols-3">{list('You match', m.matched, 'success')}{list('Partially match', m.partial, 'warning')}{list('Gaps', m.missing, 'danger')}</div>
      <div className="mt-5 grid gap-6 md:grid-cols-2">{list('Must-have requirements', a.extracted?.mustHave)}{list('Nice to have', a.extracted?.niceToHave)}{bullets('Responsibilities', a.extracted?.responsibilities)}{bullets('Portfolio ideas for this posting', a.portfolioSuggestions)}{list('Interview topics to prepare', a.interviewTopics, 'accent')}</div>
      {a.checklist?.length > 0 && (
        <div className="mt-5"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Application checklist</h4>
          <ul className="space-y-1.5">{a.checklist.map((c, i) => <li key={i}><label className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={!!c.done} onChange={() => onToggle(i)} /><span className={c.done ? 'text-muted line-through' : 'text-ink'}>{c.text} <Badge className="ml-1">{titleCase(c.category)}</Badge></span></label></li>)}</ul></div>
      )}
    </Card>
  );
}
