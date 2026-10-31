import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Check, ChevronDown, Flag, HelpCircle, MoreHorizontal, Pause, Play, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, ProgressBar, Badge, AIBadge } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { ErrorState, Notice, PageSkeleton } from '../../components/ui/Feedback';
import { SuggestionCard } from '../../components/shared/SuggestionCard';
import { ResourceLink } from '../../components/shared/ResourceLink';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, patch, post } from '../../lib/api';
import { titleCase } from '../../lib/format';

const TYPE_TONE = { learn: 'primary', practice: 'accent', project: 'success', assessment: 'warning', review: 'neutral' };

export default function RoadmapDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { data, loading, error, reload, setData, refresh } = useFetch(() => get(`/roadmaps/${id}`), [id]);
  const rm = data?.roadmap;
  useDocumentTitle(rm?.title || 'Roadmap');

  const [adaptOpen, setAdaptOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [weekly, setWeekly] = useState(null);
  const [openWeeks, setOpenWeeks] = useState(null); // Set of week numbers; null = default (current week)

  useEffect(() => { if (params.get('adapt') === '1' && rm) { setAdaptOpen(true); setParams({}, { replace: true }); } }, [rm]); // eslint-disable-line react-hooks/exhaustive-deps

  const weeks = useMemo(() => {
    if (!rm) return [];
    const m = new Map();
    for (const t of rm.tasks) {
      if (!m.has(t.week)) m.set(t.week, { week: t.week, title: t.weekTitle, stage: t.stage, tasks: [] });
      m.get(t.week).tasks.push(t);
    }
    return [...m.values()].sort((a, b) => a.week - b.week);
  }, [rm]);

  const applyTask = (task, roadmapPatch) => setData((d) => ({ roadmap: { ...d.roadmap, ...(roadmapPatch ? { status: roadmapPatch.status, progress: roadmapPatch.progress } : {}), tasks: d.roadmap.tasks.map((t) => (t.id === task.id ? task : t)) } }));

  const [setStatus, { loading: statusLoading }] = useAction(async (status) => {
    await patch(`/roadmaps/${id}`, { status });
    toast.success(status === 'paused' ? 'Roadmap paused' : 'Roadmap resumed');
    await refresh();
  });
  const [weeklyPlan, { loading: weeklyLoading, error: weeklyError }] = useAction(async () => {
    const out = await post('/suggestions/generate', { type: 'weekly_plan' });
    setWeekly(out.suggestion);
  });
  const [remove, { loading: deleting }] = useAction(async () => {
    await del(`/roadmaps/${id}`);
    toast.success('Roadmap deleted');
    navigate('/app/roadmap', { replace: true });
  });

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const current = rm.currentWeek;
  const isOpen = (w) => (openWeeks ? openWeeks.has(w) : w === current);
  const toggleWeek = (w) => setOpenWeeks((prev) => { const s = new Set(prev || [current]); s.has(w) ? s.delete(w) : s.add(w); return s; });
  const finished = rm.status === 'completed';

  return (
    <div>
      <Link to="/app/roadmap" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />All roadmaps</Link>
      <PageHeader title={rm.title} badge={<Badge tone={{ active: 'success', paused: 'warning', completed: 'primary', archived: 'neutral' }[rm.status]}>{titleCase(rm.status)}</Badge>} description={rm.summary}
        actions={<>
          {rm.status === 'active' && <Button variant="secondary" icon={Pause} loading={statusLoading} onClick={() => setStatus('paused')}>Pause</Button>}
          {rm.status === 'paused' && <Button icon={Play} loading={statusLoading} onClick={() => setStatus('active')}>Resume</Button>}
          <Button variant="secondary" icon={RefreshCw} onClick={() => setAdaptOpen(true)}>Adapt plan</Button>
          <Button variant="ghost" icon={Trash2} onClick={() => setDeleteOpen(true)} aria-label="Delete roadmap" />
        </>} />

      {rm.status === 'paused' && <Notice tone="warn" className="mb-4">This roadmap is paused. Resume it to keep your streak and weekly suggestions on track.</Notice>}
      {finished && <Notice tone="info" className="mb-4">You completed every task in this roadmap. Congratulations! Adapt it to add more advanced material.</Notice>}
      {rm.generation?.notes && <Notice tone="ai" className="mb-4"><span className="font-semibold">Latest adaptation: </span>{rm.generation.notes}</Notice>}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {weeks.length === 0 && <Notice>This roadmap has no tasks. Add one or adapt the plan.</Notice>}
          {weeks.map((w) => {
            const done = w.tasks.filter((t) => t.status === 'done').length;
            const open = isOpen(w.week);
            return (
              <Card key={w.week} className="!p-0">
                <button className="flex w-full items-center gap-3 px-5 py-4 text-left" onClick={() => toggleWeek(w.week)} aria-expanded={open}>
                  <span className={clsx('grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold', done === w.tasks.length ? 'bg-success text-white' : w.week === current ? 'bg-primary text-white' : 'bg-surface-2 text-muted')}>{done === w.tasks.length ? <Check className="h-4 w-4" /> : w.week}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">Week {w.week}{w.title ? `: ${w.title}` : ''}</span><span className="text-xs text-muted">{w.stage} · {done} of {w.tasks.length} done{w.week === current && !finished ? ' · Current' : ''}</span></span>
                  <ChevronDown className={clsx('h-5 w-5 text-muted transition', open && 'rotate-180')} />
                </button>
                {open && <ul className="space-y-3 border-t border-line px-5 py-4">{w.tasks.map((t) => <TaskRow key={t.id} task={t} onUpdate={applyTask} onReload={refresh} />)}</ul>}
              </Card>
            );
          })}
          <Button variant="secondary" icon={Plus} onClick={() => setAddOpen(true)}>Add my own task</Button>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader title="Progress" />
            <ProgressBar value={rm.progress.percent} showValue label={`${rm.progress.doneTasks} of ${rm.progress.totalTasks} tasks`} />
            <ProgressBar className="mt-3" value={rm.progress.doneHours} max={rm.progress.totalHours || 1} tone="accent" label={`${Math.round(rm.progress.doneHours)} of ${Math.round(rm.progress.totalHours)} planned hours`} size="sm" />
            <p className="mt-3 text-xs text-muted">Week {current} of {rm.totalWeeks} · Hours are estimates, not guarantees.</p>
          </Card>

          <Card>
            <CardHeader icon={CalendarDays} title="Weekly plan" subtitle="Spread your next tasks across the week." />
            <AIButton size="sm" variant="secondary" loading={weeklyLoading} onClick={weeklyPlan} disabled={rm.status !== 'active'}>Plan my week</AIButton>
            {weeklyError && <ErrorState error={weeklyError} onRetry={weeklyPlan} compact className="mt-3" />}
            {weekly && <div className="mt-4"><SuggestionCard suggestion={weekly} /></div>}
          </Card>

          {rm.milestones.length > 0 && (
            <Card>
              <CardHeader icon={Flag} title="Milestones" />
              <ol className="space-y-3">
                {rm.milestones.map((m) => (
                  <li key={m.index} className="flex gap-3">
                    <span className={clsx('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs', m.reached ? 'bg-success text-white' : 'border border-line text-muted')}>{m.reached ? <Check className="h-3.5 w-3.5" /> : m.index + 1}</span>
                    <div className="min-w-0"><p className="text-sm font-medium text-ink">{m.title}</p><p className="text-xs text-muted">After week {m.afterWeek} · {m.tasksDone}/{m.tasksTotal} tasks</p>{m.description && <p className="mt-0.5 text-xs text-muted">{m.description}</p>}</div>
                  </li>
                ))}
              </ol>
            </Card>
          )}

          <Card>
            <CardHeader title="Stages" />
            <ul className="space-y-3">{rm.stages.map((s) => <li key={s.name}><ProgressBar size="sm" value={s.tasksDone} max={s.tasksTotal || 1} label={`${s.name} (${s.tasksDone}/${s.tasksTotal})`} />{s.objective && <p className="mt-1 text-xs text-muted">{s.objective}</p>}</li>)}</ul>
          </Card>

          <Button variant="ghost" icon={RotateCcw} className="w-full text-danger" onClick={() => setResetOpen(true)}>Start over (discard progress)</Button>
        </aside>
      </div>

      <AdaptModal open={adaptOpen} onClose={() => setAdaptOpen(false)} roadmapId={id} onDone={(next) => { setData({ roadmap: next }); setAdaptOpen(false); setOpenWeeks(null); }} />
      <ResetModal open={resetOpen} onClose={() => setResetOpen(false)} roadmapId={id} doneCount={rm.progress.doneTasks} onDone={(next) => { setData({ roadmap: next }); setResetOpen(false); setOpenWeeks(null); }} />
      <AddTaskModal open={addOpen} onClose={() => setAddOpen(false)} roadmapId={id} onDone={() => { setAddOpen(false); refresh(); }} />
      <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={remove} loading={deleting} title="Delete this roadmap?" message="The roadmap and all of its tasks will be permanently deleted. Your overall progress history stays." confirmLabel="Delete roadmap" />
    </div>
  );
}

/* ------------------------------ task row ------------------------------ */

function TaskRow({ task: t, onUpdate, onReload }) {
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);
  const [minutesOpen, setMinutesOpen] = useState(false);
  const [minutes, setMinutes] = useState(Math.round(t.estimatedHours * 60));
  const [struggleOpen, setStruggleOpen] = useState(false);
  const [note, setNote] = useState('');
  const [suggestion, setSuggestion] = useState(null);

  const [setStatus, { loading }] = useAction(async (status, mins) => {
    const out = await patch(`/roadmaps/tasks/${t.id}`, { status, ...(mins != null ? { minutesSpent: Number(mins) } : {}) });
    onUpdate(out.task, out.roadmap);
    (out.achievements || []).forEach((a) => toast.success(`Achievement unlocked: ${a.title}`));
    if (status === 'done') { setMinutesOpen(false); onReload(); }
  });
  const [struggle, { loading: struggling }] = useAction(async () => {
    const out = await post(`/roadmaps/tasks/${t.id}/struggle`, note.trim() ? { note: note.trim() } : {});
    onUpdate(out.task);
    setStruggleOpen(false); setNote('');
    if (out.suggestion) setSuggestion(out.suggestion); else toast.info('Noted. We will keep an eye on this topic.');
  });
  const [removeTask, { loading: removing }] = useAction(async () => { await del(`/roadmaps/tasks/${t.id}`); toast.success('Task removed'); onReload(); });
  const done = t.status === 'done';

  return (
    <li className={clsx('rounded-xl border p-3', done ? 'border-success/30 bg-success/5' : 'border-line bg-surface-2/40')}>
      <div className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-primary" checked={done} disabled={loading}
          aria-label={done ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`}
          onChange={() => (done ? setStatus('todo') : setMinutesOpen(true))} />
        <div className="min-w-0 flex-1">
          <button className="text-left" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
            <span className={clsx('text-sm font-medium', done ? 'text-muted line-through' : 'text-ink')}>{t.title}</span>
          </button>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge tone={TYPE_TONE[t.type]}>{titleCase(t.type)}</Badge>
            <span className="text-xs text-muted">{t.estimatedHours} h{done && t.minutesSpent ? ` · ${t.minutesSpent} min spent` : ''}</span>
            {t.status === 'in_progress' && <Badge tone="warning">In progress</Badge>}
            {t.addedBy !== 'ai' && <Badge tone="accent">{t.addedBy === 'user' ? 'Added by you' : titleCase(t.addedBy)}</Badge>}
            {t.struggleCount > 0 && <Badge tone="warning">Marked difficult x{t.struggleCount}</Badge>}
          </div>
        </div>
        {!done && t.status === 'todo' && <Button size="sm" variant="ghost" onClick={() => setStatus('in_progress')} loading={loading}>Start</Button>}
      </div>

      {expanded && (
        <div className="ml-8 mt-3 space-y-3 text-sm">
          {t.description && <p className="text-muted">{t.description}</p>}
          {t.skills.length > 0 && <div className="flex flex-wrap gap-1.5">{t.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div>}
          {t.resources.length > 0 && <div className="grid gap-2">{t.resources.map((r) => <ResourceLink key={r.url} resource={{ ...r, id: r.key }} compact />)}</div>}
          <div className="flex flex-wrap gap-2">
            {!done && <Button size="sm" variant="secondary" icon={HelpCircle} onClick={() => setStruggleOpen(true)}>I am finding this hard</Button>}
            {t.addedBy === 'user' && <Button size="sm" variant="ghost" icon={Trash2} onClick={removeTask} loading={removing}>Remove</Button>}
          </div>
        </div>
      )}
      {suggestion && <div className="ml-8 mt-3"><SuggestionCard suggestion={suggestion} onChange={onReload} /></div>}

      <Modal open={minutesOpen} onClose={() => setMinutesOpen(false)} size="sm" title="Nice work! Log your time"
        footer={<><Button variant="ghost" onClick={() => setMinutesOpen(false)}>Cancel</Button><Button icon={Check} loading={loading} onClick={() => setStatus('done', minutes)}>Mark as done</Button></>}>
        <p className="mb-3 text-sm text-muted">How long did "{t.title}" take? This feeds your study hours and streak. Change it if it was different from the estimate.</p>
        <Field label="Minutes spent">{(p) => <Input {...p} type="number" min="0" max="1440" value={minutes} onChange={(e) => setMinutes(e.target.value)} data-autofocus />}</Field>
      </Modal>
      <Modal open={struggleOpen} onClose={() => setStruggleOpen(false)} size="sm" title="Finding this difficult?"
        footer={<><Button variant="ghost" onClick={() => setStruggleOpen(false)}>Cancel</Button><Button loading={struggling} onClick={struggle}>Get help</Button></>}>
        <p className="mb-3 text-sm text-muted">Tell us what is tricky (optional). We will suggest extra practice before you move on. Marking it twice also nudges your roadmap to be adapted.</p>
        <Field label="What is hard?">{(p) => <Textarea {...p} rows={3} maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} data-autofocus />}</Field>
      </Modal>
    </li>
  );
}

/* ------------------------------ modals ------------------------------ */

function AdaptModal({ open, onClose, roadmapId, onDone }) {
  const toast = useToast();
  const [notes, setNotes] = useState('');
  const [run, { loading, error, reset }] = useAction(async () => {
    const out = await post(`/roadmaps/${roadmapId}/regenerate`, { mode: 'adapt', ...(notes.trim() ? { notes: notes.trim() } : {}) });
    toast.success(`Roadmap adapted. ${out.kept} completed task${out.kept === 1 ? '' : 's'} kept.`);
    onDone(out.roadmap);
  });
  return (
    <Modal open={open} onClose={loading ? undefined : () => { reset(); onClose(); }} title="Adapt your roadmap" size="md"
      footer={<><Button variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button><AIButton loading={loading} onClick={run}>Adapt plan</AIButton></>}>
      <p className="text-sm text-muted">The AI rebuilds the <strong className="text-ink">remaining</strong> plan using your current skills, pace and the topics you found hard. Everything you have completed is kept. If the AI call fails, nothing changes.</p>
      <Field className="mt-4" label="What should change? (optional)" hint="e.g. I now have 5 hours a week, I want more project work, skip basic HTML.">{(p) => <Textarea {...p} rows={3} maxLength={800} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      {error && <ErrorState error={error} onRetry={run} compact className="mt-4" />}
    </Modal>
  );
}

function ResetModal({ open, onClose, roadmapId, doneCount, onDone }) {
  const toast = useToast();
  const [ack, setAck] = useState(false);
  const [run, { loading, error }] = useAction(async () => {
    const out = await post(`/roadmaps/${roadmapId}/regenerate`, { mode: 'reset', confirmReset: true });
    toast.success('A fresh roadmap replaced the old one');
    setAck(false);
    onDone(out.roadmap);
  });
  return (
    <Modal open={open} onClose={loading ? undefined : onClose} title="Start this roadmap over?" size="md"
      footer={<><Button variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button><AIButton variant="danger" loading={loading} disabled={!ack} onClick={run}>Discard and regenerate</AIButton></>}>
      <Notice tone="warn">This replaces the whole plan, including your {doneCount} completed task{doneCount === 1 ? '' : 's'}. Study hours already logged stay in your progress history. To keep what you have done, use <strong>Adapt plan</strong> instead.</Notice>
      <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm text-ink"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={ack} onChange={(e) => setAck(e.target.checked)} />I understand that my progress in this roadmap will be removed.</label>
      {error && <ErrorState error={error} onRetry={run} compact className="mt-4" />}
    </Modal>
  );
}

function AddTaskModal({ open, onClose, roadmapId, onDone }) {
  const [f, setF] = useState({ title: '', description: '', type: 'practice', estimatedHours: 1 });
  const [err, setErr] = useState('');
  const [run, { loading, error }] = useAction(async () => {
    await post(`/roadmaps/${roadmapId}/tasks`, { title: f.title.trim(), description: f.description.trim(), type: f.type, estimatedHours: Number(f.estimatedHours) || 1 });
    setF({ title: '', description: '', type: 'practice', estimatedHours: 1 });
    onDone();
  });
  const submit = () => { if (f.title.trim().length < 2) return setErr('Enter a task title'); setErr(''); return run(); };
  return (
    <Modal open={open} onClose={onClose} title="Add your own task" size="md" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={loading} onClick={submit}>Add task</Button></>}>
      <div className="space-y-4">
        <Field label="Title" required error={err}>{(p) => <Input {...p} maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} invalid={!!err} data-autofocus />}</Field>
        <Field label="Description (optional)">{(p) => <Textarea {...p} rows={2} maxLength={600} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Type">{(p) => <Select {...p} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['learn', 'practice', 'project', 'assessment', 'review'].map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</Select>}</Field>
          <Field label="Estimated hours">{(p) => <Input {...p} type="number" min="0.25" max="40" step="0.25" value={f.estimatedHours} onChange={(e) => setF({ ...f, estimatedHours: e.target.value })} />}</Field>
        </div>
        {error && <ErrorState error={error} compact />}
      </div>
    </Modal>
  );
}
