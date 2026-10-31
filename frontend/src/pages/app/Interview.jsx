import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lightbulb, Mic, Play, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, Badge, AIBadge, Ring, ProgressBar, Pagination } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Select, Textarea, Input } from '../../components/ui/Form';
import { EmptyState, ErrorState, Notice, PageSkeleton, SkeletonCards } from '../../components/ui/Feedback';
import { ConfirmDialog } from '../../components/ui/Modal';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { ResourceLink } from '../../components/shared/ResourceLink';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, post } from '../../lib/api';
import { longDate, titleCase } from '../../lib/format';

const VERDICT_TONE = { strong: 'success', good: 'primary', partial: 'warning', weak: 'danger' };
const scoreTone = (n) => (n >= 75 ? 'success' : n >= 60 ? 'primary' : n >= 40 ? 'warning' : 'danger');

export default function Interview() {
  useDocumentTitle('Interview Preparation');
  const [activeId, setActiveId] = useState(null);
  return activeId ? <SessionView id={activeId} onBack={() => setActiveId(null)} /> : <Home onOpen={setActiveId} />;
}

/* ------------------------------ home ------------------------------ */

function Home({ onOpen }) {
  const toast = useToast();
  const stats = useFetch(() => get('/interview/stats'), []);
  const [page, setPage] = useState(1);
  const sessions = useFetch(() => get('/interview/sessions', { page, limit: 6 }), [page]);
  const roles = useFetch(() => get('/meta/roles'), []);
  const profile = useFetch(() => get('/profile'), []);
  const [form, setForm] = useState({ role: '', difficulty: 'beginner', technical: 3, conceptual: 2, behavioral: 1, coding: 1 });
  const [toDelete, setToDelete] = useState(null);
  const role = form.role || profile.data?.profile?.targetRole || '';
  const total = ['technical', 'conceptual', 'behavioral', 'coding'].reduce((a, k) => a + Number(form[k]), 0);

  const [start, { loading, error, reset }] = useAction(async () => {
    const out = await post('/interview/sessions', { role, difficulty: form.difficulty, counts: { technical: Number(form.technical), conceptual: Number(form.conceptual), behavioral: Number(form.behavioral), coding: Number(form.coding) } });
    onOpen(out.session.id);
  });
  const remove = async () => { try { await del(`/interview/sessions/${toDelete.id}`); toast.success('Session deleted'); sessions.refresh(); stats.refresh(); } catch (e) { toast.error(parseError(e).message); } setToDelete(null); };
  const s = stats.data;

  return (
    <div>
      <PageHeader title="Interview Preparation" description="Practise role-specific questions, get feedback on your answers, and see which topics need work." badge={<AIBadge />} />
      <AIStatusNotice />
      <Notice className="mb-6">Scores are AI practice feedback on your written answers. They do not predict real interview or hiring results.</Notice>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader icon={Mic} title="Start a practice session" subtitle="Questions are generated for your role, level and weaker topics." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role" required>
                {(p) => (
                  <Select {...p} value={role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option value="">Select a role…</option>
                    {(roles.data?.roles || []).map((r) => <option key={r.id} value={r.title}>{r.title}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Difficulty">{(p) => <Select {...p} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>{['beginner', 'intermediate', 'advanced'].map((d) => <option key={d} value={d}>{titleCase(d)}</option>)}</Select>}</Field>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {['technical', 'conceptual', 'behavioral', 'coding'].map((k) => <Field key={k} label={titleCase(k)}>{(p) => <Input {...p} type="number" min="0" max="8" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}</Field>)}
            </div>
            <p className={clsx('mt-2 text-xs', total < 1 || total > 12 ? 'text-danger' : 'text-muted')}>{total} question{total === 1 ? '' : 's'} (choose 1 to 12)</p>
            {error && <ErrorState error={error} onRetry={start} compact className="mt-4" />}
            <div className="mt-4"><AIButton icon={Play} loading={loading} disabled={!role || total < 1 || total > 12} onClick={() => { reset(); start(); }}>Start session</AIButton></div>
          </Card>

          <Card>
            <CardHeader title="Past sessions" />
            {sessions.loading && <SkeletonCards count={2} className="h-14" />}
            {sessions.error && <ErrorState error={sessions.error} onRetry={sessions.reload} compact />}
            {sessions.data?.items.length === 0 && <EmptyState icon={Mic} title="No sessions yet" description="Start your first session to see your results here." />}
            <ul className="divide-y divide-line">
              {(sessions.data?.items || []).map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-3">
                  <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(x.id)}>
                    <span className="block truncate font-medium text-ink hover:text-primary">{x.role} · {titleCase(x.difficulty)}</span>
                    <span className="text-xs text-muted">{longDate(x.createdAt)} · {x.answered}/{x.questionCount} answered · {x.status === 'completed' ? 'Completed' : 'In progress'}</span>
                  </button>
                  {x.overallScore != null && <Badge tone={scoreTone(x.overallScore)}>{x.overallScore}</Badge>}
                  <button aria-label="Delete session" className="text-muted hover:text-danger" onClick={() => setToDelete(x)}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <Pagination meta={sessions.data?.meta} onPage={setPage} />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader title="Your practice stats" />
            {stats.loading ? <SkeletonCards count={1} className="h-24" /> : s?.answers ? (
              <>
                <div className="flex items-center gap-4"><Ring value={s.average} size={80} label="Average score" sub="avg" /><p className="text-sm text-muted"><span className="font-semibold text-ink">{s.answers}</span> answers across <span className="font-semibold text-ink">{s.topics.length}</span> topics</p></div>
                <h4 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-muted">Topic performance</h4>
                <ul className="space-y-2.5">{s.topics.slice(0, 8).map((t) => <li key={t.topic}><ProgressBar size="sm" tone={scoreTone(t.avgScore)} value={t.avgScore} label={`${t.topic} (${t.count})`} showValue /></li>)}</ul>
                <p className="mt-3 text-xs text-muted">Topics under {s.threshold} are treated as needing practice.</p>
              </>
            ) : <p className="text-sm text-muted">Answer a few questions to see your scores by topic.</p>}
          </Card>
          {s?.practice?.length > 0 && (
            <Card>
              <CardHeader icon={Lightbulb} title="Practise these topics" />
              <div className="space-y-4">{s.practice.map((p) => <div key={p.topic}><p className="mb-1.5 text-sm font-semibold text-ink">{p.topic} <span className="font-normal text-muted">(avg {p.avgScore})</span></p><div className="grid gap-2">{p.resources.map((r) => <ResourceLink key={r.id} resource={r} compact />)}{p.resources.length === 0 && <p className="text-xs text-muted">No catalog resource matched this topic. Search for it in Learning Resources.</p>}</div></div>)}</div>
            </Card>
          )}
          {s?.note && <p className="text-xs text-muted">{s.note}</p>}
        </aside>
      </div>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this session?" message="The session and your answers will be permanently deleted." confirmLabel="Delete" />
    </div>
  );
}

/* ------------------------------ session ------------------------------ */

function SessionView({ id, onBack }) {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useFetch(() => get(`/interview/sessions/${id}`), [id]);
  const [finish, { loading: finishing, error: finishError }] = useAction(async () => {
    const out = await post(`/interview/sessions/${id}/finish`);
    setData({ session: out.session });
    toast.success('Session complete');
  });
  if (loading) return <PageSkeleton />;
  if (error) return <div><Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Back</Button><ErrorState error={error} onRetry={reload} className="mt-4" /></div>;
  const s = data.session;
  const answered = s.questions.filter((q) => q.answered).length;
  const done = s.status === 'completed';

  const onAnswered = (qid, attempt, meta) => setData((d) => ({ session: { ...d.session, questions: d.session.questions.map((q) => (q.qid === qid ? { ...q, attempts: [...(q.attempts || []), attempt], answered: true, rubric: meta.rubric, bestScore: Math.max(q.bestScore ?? 0, attempt.score) } : q)) } }));

  return (
    <div>
      <Button variant="ghost" icon={ArrowLeft} onClick={onBack} className="mb-3">All sessions</Button>
      <PageHeader title={`${s.role} interview`} description={`${titleCase(s.difficulty)} level · ${answered} of ${s.questions.length} questions answered`} badge={<Badge tone={done ? 'success' : 'warning'}>{done ? 'Completed' : 'In progress'}</Badge>}
        actions={!done && <Button icon={CheckCircle2} onClick={finish} loading={finishing} disabled={answered === 0}>Finish session</Button>} />
      {finishError && <ErrorState error={finishError} compact className="mb-4" />}
      {done && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-center gap-6"><Ring value={s.overallScore} size={96} label="Overall score" sub="overall" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">Session summary</p>
              <ul className="mt-2 space-y-1.5">{s.topicScores.map((t) => <li key={t.topic}><ProgressBar size="sm" tone={scoreTone(t.avgScore)} value={t.avgScore} label={t.topic} showValue /></li>)}</ul>
              {s.weakTopics.length > 0 && <p className="mt-3 text-sm text-warning">Needs more practice: {s.weakTopics.join(', ')}. We will suggest extra practice in your roadmap.</p>}
            </div>
          </div>
        </Card>
      )}
      <div className="space-y-5">{s.questions.map((q, i) => <QuestionCard key={q.qid} sessionId={id} q={q} index={i} onAnswered={onAnswered} />)}</div>
    </div>
  );
}

function QuestionCard({ sessionId, q, index, onAnswered }) {
  const [answer, setAnswer] = useState('');
  const [last, setLast] = useState(null);
  const [left, setLeft] = useState(null);
  const [hints, setHints] = useState(false);
  const [submit, { loading, error }] = useAction(async () => {
    const out = await post(`/interview/sessions/${sessionId}/questions/${q.qid}/answer`, { answer: answer.trim() });
    setLast(out.attempt); setLeft(out.question.attemptsLeft);
    onAnswered(q.qid, out.attempt, out.question);
    setAnswer('');
  });
  const attempts = q.attempts || [];
  const attempt = last || attempts[attempts.length - 1];
  const exhausted = left === 0 || attempts.length >= 5;

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-gradient text-sm font-bold text-white">{index + 1}</span>
        <Badge tone="primary">{titleCase(q.type)}</Badge><Badge>{q.topic}</Badge>
        {q.bestScore != null && <Badge tone={scoreTone(q.bestScore)} className="ml-auto">Best: {q.bestScore}</Badge>}
      </div>
      <p className="mt-3 whitespace-pre-wrap text-ink">{q.prompt}</p>
      {q.testCases?.length > 0 && (
        <div className="mt-3 rounded-xl border border-line bg-surface-2/50 p-3 text-xs"><p className="mb-1 font-semibold text-ink">Examples</p>{q.testCases.map((t, i) => <p key={i} className="font-mono text-muted">Input: {t.input} → Expected: {t.expectedOutput}{t.note ? ` (${t.note})` : ''}</p>)}</div>
      )}
      {q.hints?.length > 0 && <div className="mt-3"><button className="text-sm font-medium text-primary" onClick={() => setHints((h) => !h)} aria-expanded={hints}>{hints ? 'Hide hints' : 'Need a hint?'}</button>{hints && <ul className="mt-2 list-disc pl-5 text-sm text-muted">{q.hints.map((h) => <li key={h}>{h}</li>)}</ul>}</div>}

      {!exhausted && (
        <div className="mt-4">
          <Field label={attempts.length ? 'Try again with an improved answer' : 'Your answer'}>
            {(p) => <Textarea {...p} rows={q.type === 'coding' ? 8 : 5} maxLength={8000} value={answer} onChange={(e) => setAnswer(e.target.value)} className={clsx(q.type === 'coding' && 'font-mono text-xs')} placeholder={q.type === 'coding' ? 'Write your solution or pseudocode…' : 'Write your answer in your own words…'} />}
          </Field>
          {error && <ErrorState error={error} onRetry={submit} compact className="mt-3" />}
          <AIButton className="mt-3" loading={loading} loadingText="Evaluating your answer…" disabled={answer.trim().length < 5} onClick={submit}>{attempts.length ? 'Submit new attempt' : 'Submit answer'}</AIButton>
          {left != null && <span className="ml-3 text-xs text-muted">{left} attempt{left === 1 ? '' : 's'} left</span>}
        </div>
      )}
      {exhausted && <p className="mt-4 text-sm text-muted">You have used all attempts for this question.</p>}

      {attempt && <Feedback attempt={attempt} rubric={q.rubric} />}
    </Card>
  );
}

function Feedback({ attempt: a, rubric }) {
  return (
    <div className="mt-5 space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm" aria-live="polite">
      <div className="flex items-center gap-3"><Ring value={a.score} size={64} stroke={7} label="Score" /><div><Badge tone={VERDICT_TONE[a.verdict] || 'neutral'}>{titleCase(a.verdict || 'feedback')}</Badge><p className="mt-1 text-xs text-muted">Practice feedback from AI</p></div></div>
      <p className="text-ink">{a.feedback}</p>
      {a.strengths?.length > 0 && <div><h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-success">Strengths</h4><ul className="list-disc pl-5 text-muted">{a.strengths.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {a.improvements?.length > 0 && <div><h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-warning">To improve</h4><ul className="list-disc pl-5 text-muted">{a.improvements.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {a.improvedAnswer && <div><h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">A stronger answer</h4><p className="whitespace-pre-wrap text-muted">{a.improvedAnswer}</p></div>}
      {a.conceptExplanation && <div><h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Concept explained</h4><p className="whitespace-pre-wrap text-muted">{a.conceptExplanation}</p></div>}
      {rubric?.length > 0 && <div><h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">What a strong answer covers</h4><ul className="list-disc pl-5 text-muted">{rubric.map((x) => <li key={x}>{x}</li>)}</ul></div>}
    </div>
  );
}
