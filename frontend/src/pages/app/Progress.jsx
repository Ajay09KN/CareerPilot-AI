import { useState } from 'react';
import { Award, CheckCircle2, Clock, FolderKanban, Flame, Lock, Mic, Plus, TrendingUp } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import clsx from 'clsx';
import { PageHeader, ProgressBar, StatTile, Badge, Tabs } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/Form';
import { TagInput } from '../../components/ui/Inputs';
import { EmptyState, ErrorState, PageSkeleton } from '../../components/ui/Feedback';
import { Modal } from '../../components/ui/Modal';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useThemeColors } from '../../hooks/useThemeColors';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { get, post } from '../../lib/api';
import { longDate, shortDate } from '../../lib/format';

export default function Progress() {
  useDocumentTitle('Progress Tracking');
  const [days, setDays] = useState(30);
  const { data: d, loading, error, reload, refresh } = useFetch(() => get('/progress', { days }), [days]);
  const [logOpen, setLogOpen] = useState(false);
  const c = useThemeColors();

  if (loading && !d) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const hasActivity = d.series.some((x) => x.minutes > 0 || x.tasks > 0);
  const earned = d.achievements.filter((a) => a.earned);
  const tick = { fill: c.muted, fontSize: 11 };
  const tooltip = { contentStyle: { background: c.surface, border: `1px solid ${c.line}`, borderRadius: 12, color: c.text, fontSize: 12 }, labelStyle: { color: c.text }, cursor: { fill: `${c.primary}22` } };

  return (
    <div>
      <PageHeader title="Progress Tracking" description="Everything here is calculated from what you have actually completed and logged." actions={<Button icon={Plus} onClick={() => setLogOpen(true)}>Log study time</Button>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={Clock} label="Hours studied" value={d.totals.hours} tone="accent" hint={`${d.totals.activeDays} active day${d.totals.activeDays === 1 ? '' : 's'}`} />
        <StatTile icon={CheckCircle2} label="Tasks completed" value={d.totals.tasksDone} tone="success" />
        <StatTile icon={Flame} label="Current streak" value={`${d.streak.current} day${d.streak.current === 1 ? '' : 's'}`} hint={`Longest: ${d.streak.longest}`} tone="warning" />
        <StatTile icon={FolderKanban} label="Projects done" value={d.totals.projectsDone} tone="primary" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader icon={TrendingUp} title="Study activity" action={<Tabs value={days} onChange={setDays} tabs={[{ value: 7, label: '7d' }, { value: 30, label: '30d' }, { value: 90, label: '90d' }]} />} />
          {!hasActivity ? <EmptyState icon={TrendingUp} title="No activity in this period" description="Complete roadmap tasks or log study time to see your trend." /> : (
            <>
              <div className="h-60" role="img" aria-label={`Hours studied per day over the last ${days} days`}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={d.series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs><linearGradient id="hrs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c.primary} stopOpacity={0.5} /><stop offset="100%" stopColor={c.primary} stopOpacity={0.02} /></linearGradient></defs>
                    <CartesianGrid stroke={c.line} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={tick} tickFormatter={shortDate} minTickGap={24} stroke={c.line} />
                    <YAxis tick={tick} stroke={c.line} allowDecimals={false} unit="h" />
                    <Tooltip {...tooltip} labelFormatter={longDate} formatter={(v) => [`${v} h`, 'Studied']} />
                    <Area type="monotone" dataKey="hours" stroke={c.primary} strokeWidth={2} fill="url(#hrs)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <h3 className="mb-1 mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Tasks completed per day</h3>
              <div className="h-32" role="img" aria-label="Tasks completed per day">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d.series} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                    <XAxis dataKey="date" tick={tick} tickFormatter={shortDate} minTickGap={24} stroke={c.line} />
                    <YAxis tick={tick} stroke={c.line} allowDecimals={false} />
                    <Tooltip {...tooltip} labelFormatter={longDate} formatter={(v) => [v, 'Tasks']} />
                    <Bar dataKey="tasks" fill={c.accent} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="This week" subtitle={`Since ${longDate(d.weeklyGoals.weekStart)}`} />
            <div className="space-y-4">
              <ProgressBar value={d.weeklyGoals.hours} max={d.weeklyGoals.goalHours} tone="accent" label={`Hours: ${d.weeklyGoals.hours} of ${d.weeklyGoals.goalHours}`} />
              <ProgressBar value={d.weeklyGoals.tasks} max={d.weeklyGoals.goalTasks} tone="success" label={`Tasks: ${d.weeklyGoals.tasks} of ${d.weeklyGoals.goalTasks}`} />
            </div>
          </Card>
          <Card>
            <CardHeader icon={Mic} title="Interview practice" />
            {d.totals.interviewAnswers ? <p className="text-sm text-muted"><span className="font-semibold text-ink">{d.totals.interviewAnswers}</span> answers · best score <span className="font-semibold text-ink">{d.totals.bestInterviewScore}</span></p> : <p className="text-sm text-muted">No practice answers yet.</p>}
          </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Roadmap completion" />
          {d.roadmaps.length === 0 ? <p className="text-sm text-muted">No roadmaps yet.</p> : <ul className="space-y-4">{d.roadmaps.map((r) => <li key={r.id}><ProgressBar value={r.percent} showValue label={`${r.title} (${r.doneTasks}/${r.totalTasks})`} /></li>)}</ul>}
        </Card>
        <Card>
          <CardHeader title="Skills you have practised" subtitle="From completed tasks and logged study time." />
          {d.skillsPracticed.length === 0 ? <p className="text-sm text-muted">Complete tasks to see which skills you have practised.</p> : <div className="flex flex-wrap gap-2">{d.skillsPracticed.map((s) => <Badge key={s.skill} tone={s.recent ? 'success' : 'neutral'}>{s.skill} · {s.tasks}</Badge>)}</div>}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader icon={Award} title="Achievements" subtitle={`${earned.length} of ${d.achievements.length} unlocked`} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {d.achievements.map((a) => (
            <li key={a.key} className={clsx('flex items-start gap-3 rounded-xl border p-3', a.earned ? 'border-warning/40 bg-warning/5' : 'border-line opacity-70')}>
              <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', a.earned ? 'bg-warning/20 text-warning' : 'bg-surface-2 text-muted')}>{a.earned ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}</span>
              <div className="min-w-0"><p className="text-sm font-semibold text-ink">{a.title}</p><p className="text-xs text-muted">{a.description}</p>{a.earnedAt && <p className="mt-0.5 text-xs text-warning">Earned {longDate(a.earnedAt)}</p>}</div>
            </li>
          ))}
        </ul>
      </Card>
      <LogModal open={logOpen} onClose={() => setLogOpen(false)} onDone={() => { setLogOpen(false); refresh(); }} />
    </div>
  );
}

function LogModal({ open, onClose, onDone }) {
  const toast = useToast();
  const [minutes, setMinutes] = useState(30);
  const [skills, setSkills] = useState([]);
  const [note, setNote] = useState('');
  const [run, { loading, error }] = useAction(async () => {
    const out = await post('/progress/log', { minutes: Number(minutes), skills, ...(note.trim() ? { note: note.trim() } : {}) });
    (out.achievements || []).forEach((a) => toast.success(`Achievement unlocked: ${a.title}`));
    toast.success('Study time logged');
    setSkills([]); setNote('');
    onDone();
  });
  const bad = !(Number(minutes) >= 1 && Number(minutes) <= 720);
  return (
    <Modal open={open} onClose={onClose} title="Log study time" size="md" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={loading} disabled={bad} onClick={run}>Log time</Button></>}>
      <p className="mb-4 text-sm text-muted">For learning you did outside roadmap tasks, such as reading, a course or practice. It counts towards your hours and streak.</p>
      <div className="space-y-4">
        <Field label="Minutes studied" error={bad ? 'Enter 1 to 720 minutes' : ''}>{(p) => <Input {...p} type="number" min="1" max="720" value={minutes} onChange={(e) => setMinutes(e.target.value)} data-autofocus />}</Field>
        <Field label="Skills practised (optional)">{() => <TagInput label="Skills practised" value={skills} onChange={setSkills} max={10} placeholder="e.g. JavaScript, then Enter" />}</Field>
        <Field label="Note (optional)">{(p) => <Input {...p} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        {error && <ErrorState error={error} compact />}
      </div>
    </Modal>
  );
}
