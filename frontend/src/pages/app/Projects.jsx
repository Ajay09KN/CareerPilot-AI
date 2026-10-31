import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, ChevronDown, ExternalLink, FolderKanban, Sparkles, Trash2, X } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, Badge, AIBadge, Pagination, Tabs } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import { EmptyState, ErrorState, SkeletonCards } from '../../components/ui/Feedback';
import { ConfirmDialog } from '../../components/ui/Modal';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, patch, post } from '../../lib/api';
import { DIFFICULTY_STYLE, titleCase } from '../../lib/format';

const STATUSES = ['recommended', 'saved', 'planned', 'in_progress', 'completed'];

export default function Projects() {
  useDocumentTitle('Project Recommendations');
  const toast = useToast();
  const [params] = useSearchParams();
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const list = useFetch(() => get('/projects', { page, limit: 8, ...(tab !== 'all' ? { status: tab } : {}) }), [tab, page]);
  const [focus, setFocus] = useState('');
  const [count, setCount] = useState(4);
  const formRef = useRef(null);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => { if (params.get('generate') === '1') formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [generate, { loading, error, reset }] = useAction(async () => {
    const out = await post('/projects/recommend', { count: Number(count), ...(focus.trim() ? { focus: focus.trim() } : {}) });
    toast.success(`${out.projects.length} project ideas added`);
    setTab('all'); setPage(1);
    await list.reload();
  });
  const remove = async () => { try { await del(`/projects/${toDelete.id}`); toast.success('Project removed'); list.refresh(); } catch (e) { toast.error(parseError(e).message); } setToDelete(null); };
  const counts = list.data?.counts || {};
  const total = Object.entries(counts).filter(([k]) => k !== 'dismissed').reduce((a, [, v]) => a + v, 0);

  return (
    <div>
      <PageHeader title="Project Recommendations" description="Portfolio projects matched to your level and target role. Track them from idea to completion." badge={<AIBadge />} />
      <AIStatusNotice />
      <div ref={formRef}><Card className="mb-6">
        <CardHeader icon={Sparkles} title="Get project ideas" subtitle="New ideas avoid projects you already have or completed." />
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Focus (optional)">{(p) => <Input {...p} maxLength={300} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. something using APIs, a data visualisation project" />}</Field>
          <Field label="How many">{(p) => <Select {...p} value={count} onChange={(e) => setCount(e.target.value)}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</Select>}</Field>
        </div>
        {error && <ErrorState error={error} onRetry={generate} compact className="mt-4" />}
        {error?.code === 'PROFILE_INCOMPLETE' && <Button to="/app/profile" variant="secondary" className="mt-3">Complete my profile</Button>}
        <div className="mt-4"><AIButton loading={loading} onClick={() => { reset(); generate(); }}>Recommend projects</AIButton></div>
      </Card></div>

      <Tabs className="mb-5 w-fit max-w-full" value={tab} onChange={(v) => { setTab(v); setPage(1); }} tabs={[{ value: 'all', label: 'All', count: total }, ...STATUSES.map((s) => ({ value: s, label: titleCase(s), count: counts[s] || 0 }))]} />
      {list.loading && <SkeletonCards count={3} className="h-40" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && list.data.items.length === 0 && <EmptyState icon={FolderKanban} title={tab === 'all' ? 'No projects yet' : `No ${titleCase(tab).toLowerCase()} projects`} description="Generate ideas above to start building your portfolio." />}
      <div className="space-y-4">
        {(list.data?.items || []).map((p) => <ProjectCard key={p.id} project={p} onChanged={list.refresh} onDelete={() => setToDelete(p)} />)}
      </div>
      <Pagination meta={list.data?.meta} onPage={setPage} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Remove this project?" message={`"${toDelete?.title}" will be permanently removed.`} confirmLabel="Remove" />
    </div>
  );
}

function ProjectCard({ project: initial, onChanged, onDelete }) {
  const toast = useToast();
  const [p, setP] = useState(initial);
  const [open, setOpen] = useState(false);
  const [repo, setRepo] = useState(initial.repoUrl || '');
  const [notes, setNotes] = useState(initial.notes || '');
  const [update, { loading, error }] = useAction(async (body) => {
    const out = await patch(`/projects/${p.id}`, body);
    setP(out.project);
    (out.achievements || []).forEach((a) => toast.success(`Achievement unlocked: ${a.title}`));
    if (body.status) { toast.success(body.status === 'completed' ? 'Project completed. Great work!' : 'Status updated'); onChanged(); }
    else toast.success('Saved');
  });

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-ink">{p.title}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge className={DIFFICULTY_STYLE?.[p.difficulty]}>{titleCase(p.difficulty)}</Badge>
            <Badge>About {p.estimatedHours} h</Badge>
            <Badge tone={p.status === 'completed' ? 'success' : p.status === 'in_progress' ? 'warning' : 'primary'}>{titleCase(p.status)}</Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select aria-label="Project status" className="!w-auto" value={p.status} disabled={loading} onChange={(e) => update({ status: e.target.value })}>
            {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          {p.status === 'recommended' && <Button variant="ghost" size="sm" icon={Bookmark} onClick={() => update({ status: 'saved' })} aria-label="Save project" />}
          <Button variant="ghost" size="sm" icon={Trash2} onClick={onDelete} aria-label="Remove project" />
        </div>
      </div>
      <p className="mt-3 text-sm text-ink">{p.overview}</p>
      {p.reason && <p className="mt-2 text-sm text-muted"><span className="font-medium text-ink">Why this project: </span>{p.reason}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">{p.technologies.map((t) => <Badge key={t} tone="accent">{t}</Badge>)}</div>

      <button className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Hide details' : 'Show details'}<ChevronDown className={clsx('h-4 w-4 transition', open && 'rotate-180')} /></button>
      {open && (
        <div className="mt-4 space-y-4 text-sm">
          {p.problemStatement && <Section title="Problem">{p.problemStatement}</Section>}
          <List title="Core features" items={p.features} />
          <List title="Implementation steps" items={p.implementationSteps} ordered />
          <List title="Stretch features" items={p.advancedFeatures} />
          {p.skills.length > 0 && <Section title="Skills it builds"><div className="flex flex-wrap gap-1.5">{p.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div></Section>}
          {p.portfolioValue && <Section title="Portfolio value">{p.portfolioValue}</Section>}
          {p.resources.length > 0 && <Section title="Helpful resources"><ul className="space-y-1">{p.resources.map((r) => <li key={r.url}><a className="inline-flex items-center gap-1 text-primary hover:underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}<ExternalLink className="h-3 w-3" /></a></li>)}</ul></Section>}
          <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <Field label="Repository or demo link">{(f) => <Input {...f} type="url" placeholder="https://github.com/you/project" maxLength={300} value={repo} onChange={(e) => setRepo(e.target.value)} />}</Field>
            <Field label="Your notes">{(f) => <Textarea {...f} rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
          </div>
          {error && <ErrorState error={error} compact />}
          <Button size="sm" variant="secondary" loading={loading} onClick={() => update({ repoUrl: repo.trim(), notes: notes.trim() })}>Save link and notes</Button>
        </div>
      )}
    </Card>
  );
}

const Section = ({ title, children }) => <div><h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4><div className="text-ink">{children}</div></div>;
function List({ title, items, ordered }) {
  if (!items?.length) return null;
  const L = ordered ? 'ol' : 'ul';
  return <Section title={title}><L className={clsx('space-y-0.5 pl-5 text-muted', ordered ? 'list-decimal' : 'list-disc')}>{items.map((i) => <li key={i}>{i}</li>)}</L></Section>;
}
