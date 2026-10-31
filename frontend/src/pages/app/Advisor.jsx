import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Bot, Compass, GitCompare, Map as MapIcon, MessageSquare, Plus, Send, Sparkles, Trash2, User as UserIcon } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, Tabs, Badge, AIBadge } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { EmptyState, ErrorState, Notice, PageSkeleton, Spinner } from '../../components/ui/Feedback';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { ResourceLink } from '../../components/shared/ResourceLink';
import { Markdown } from '../../components/shared/Markdown';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, post } from '../../lib/api';
import { titleCase } from '../../lib/format';

const FIT_TONE = { strong: 'success', good: 'primary', stretch: 'warning' };

export default function Advisor() {
  useDocumentTitle('AI Career Advisor');
  const [tab, setTab] = useState('recs');
  return (
    <div>
      <PageHeader title="AI Career Advisor" description="Career paths matched to your profile, with the reasoning shown. Chat with the assistant for anything else." badge={<AIBadge />} />
      <AIStatusNotice />
      <Tabs className="mb-6 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'recs', label: 'Recommendations', icon: Compass }, { value: 'compare', label: 'Compare paths', icon: GitCompare }, { value: 'chat', label: 'Assistant chat', icon: MessageSquare }]} />
      {tab === 'recs' && <Recommendations />}
      {tab === 'compare' && <Compare />}
      {tab === 'chat' && <Chat />}
    </div>
  );
}

/* ------------------------------ recommendations ------------------------------ */

function Recommendations() {
  const toast = useToast();
  const navigate = useNavigate();
  const latest = useFetch(() => get('/careers/latest'), []);
  const [rec, setRec] = useState(null);
  const [note, setNote] = useState('');
  const [count, setCount] = useState(3);
  const [generate, { loading, error, reset }] = useAction(async () => {
    const out = await post('/careers/recommend', { count: Number(count), ...(note.trim() ? { note: note.trim() } : {}) });
    setRec(out.recommendation);
    toast.success('New recommendations are ready');
  });
  const current = rec || latest.data?.recommendation;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={Sparkles} title="Get career recommendations" subtitle="Based on your skills, interests, education and goals. Takes up to a minute." />
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Anything specific to consider? (optional)">{(p) => <Textarea {...p} rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I prefer remote-friendly roles, I enjoy maths, I dislike front-end styling" />}</Field>
          <Field label="How many paths">{(p) => <Select {...p} value={count} onChange={(e) => setCount(e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select>}</Field>
        </div>
        {error && <ErrorState error={error} onRetry={generate} compact className="mt-4" />}
        <div className="mt-4"><AIButton onClick={() => { reset(); generate(); }} loading={loading}>{current ? 'Generate new recommendations' : 'Recommend careers for me'}</AIButton></div>
        {error?.code === 'PROFILE_INCOMPLETE' && <Button to="/app/profile" variant="secondary" className="mt-3">Complete my profile</Button>}
      </Card>

      {latest.loading && !current && <PageSkeleton />}
      {latest.error && <ErrorState error={latest.error} onRetry={latest.reload} />}
      {!latest.loading && !current && !latest.error && <EmptyState icon={Compass} title="No recommendations yet" description="Generate your first set to see which careers fit you and why." />}
      {current && (
        <div className="space-y-5">
          <Notice tone="ai">{current.summary} <span className="mt-1 block text-xs text-muted">{current.disclaimer}</span></Notice>
          {current.recommendations.map((r, i) => <CareerCard key={r.id} rec={r} rank={i + 1} recommendationId={current.id} onRoadmap={(roleId) => navigate(`/app/roadmap?role=${encodeURIComponent(r.role)}&rec=${current.id}`)} />)}
        </div>
      )}
    </div>
  );
}

function List({ title, items, tone }) {
  if (!items?.length) return null;
  return (
    <div>
      <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4>
      <div className="flex flex-wrap gap-1.5">{items.map((x) => <Badge key={x} tone={tone}>{x}</Badge>)}</div>
    </div>
  );
}

function CareerCard({ rec: r, rank, recommendationId, onRoadmap }) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const [save, { loading }] = useAction(async () => {
    try {
      await post('/saved', { kind: 'career', title: r.role, summary: r.whyItSuits.slice(0, 600), sourceId: `${recommendationId}:${r.id}`, payload: { recommendationId, career: r } });
      toast.success('Saved to your recommendations');
    } catch (e) {
      if (parseError(e).code !== 'ALREADY_SAVED') throw e;
      toast.info('Already saved');
    }
    setSaved(true);
  });

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-gradient font-bold text-white">{rank}</span>
          <div>
            <h3 className="text-lg font-semibold text-ink">{r.role}</h3>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge tone={FIT_TONE[r.fitLevel]}>{titleCase(r.fitLevel)} fit</Badge>
              <Badge>Interest match: {r.interestAlignment}</Badge>
              <Badge>Difficulty {r.difficulty}/5</Badge>
              <Badge>About {r.estimatedWeeks.min} to {r.estimatedWeeks.max} weeks</Badge>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={Bookmark} onClick={save} loading={loading} disabled={saved}>{saved ? 'Saved' : 'Save'}</Button>
          <Button size="sm" icon={MapIcon} onClick={() => onRoadmap(r.roleId)}>Build roadmap</Button>
        </div>
      </div>

      <p className="mt-4 text-sm text-ink">{r.whyItSuits}</p>
      {r.estimateNote && <p className="mt-2 text-xs text-muted">{r.estimateNote}</p>}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <List title="Technical skills" items={r.requiredSkills.technical} tone="primary" />
        <List title="Non-technical skills" items={r.requiredSkills.nontechnical} />
        <List title="Languages and tools" items={r.languagesAndTools} tone="accent" />
        <List title="Prerequisites" items={r.prerequisites} />
      </div>

      {r.learningSequence.length > 0 && (
        <div className="mt-5">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Suggested learning sequence</h4>
          <ol className="space-y-2">{r.learningSequence.map((s, i) => <li key={i} className="rounded-xl border border-line bg-surface-2/40 p-3 text-sm"><span className="font-semibold text-ink">{s.stage || `Step ${i + 1}`}</span><span className="text-muted">: {s.focus.join(', ')}</span></li>)}</ol>
        </div>
      )}
      {r.recommendedProjects.length > 0 && (
        <div className="mt-5">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Project ideas</h4>
          <ul className="grid gap-2 sm:grid-cols-2">{r.recommendedProjects.map((p) => <li key={p.title} className="rounded-xl border border-line bg-surface-2/40 p-3 text-sm"><span className="font-medium text-ink">{p.title}</span> <Badge>{titleCase(p.level)}</Badge>{p.summary && <p className="mt-1 text-xs text-muted">{p.summary}</p>}</li>)}</ul>
        </div>
      )}
      {r.preparationTimeline && <p className="mt-5 text-sm text-muted"><span className="font-semibold text-ink">Preparation timeline: </span>{r.preparationTimeline}</p>}
      {r.internshipPrep.length > 0 && <div className="mt-5"><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Internship preparation</h4><ul className="list-disc space-y-0.5 pl-5 text-sm text-muted">{r.internshipPrep.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {r.resources.length > 0 && <div className="mt-5"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Learning resources</h4><div className="grid gap-2 sm:grid-cols-2">{r.resources.map((x) => <ResourceLink key={x.id} resource={x} compact />)}</div></div>}
      {r.alternativePaths.length > 0 && <div className="mt-5"><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Related paths to consider</h4><ul className="space-y-1 text-sm text-muted">{r.alternativePaths.map((a) => <li key={a.role}><span className="font-medium text-ink">{a.role}</span>{a.reason ? `: ${a.reason}` : ''}</li>)}</ul></div>}
      {r.nextActions.length > 0 && <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 p-3"><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-primary">Next actions</h4><ul className="list-disc space-y-0.5 pl-5 text-sm text-ink">{r.nextActions.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {r.searchTopics.length > 0 && <p className="mt-4 text-xs text-muted">Search topics to explore: {r.searchTopics.join(' · ')}</p>}
    </Card>
  );
}

/* ------------------------------ compare ------------------------------ */

function Compare() {
  const roles = useFetch(() => get('/meta/roles'), []);
  const [picked, setPicked] = useState([]);
  const [run, { loading, error }] = useAction(async () => post('/careers/compare', { roleIds: picked }));
  const [result, setResult] = useState(null);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));
  const go = async () => { const out = await run(); if (out) setResult(out); };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader icon={GitCompare} title="Compare career paths" subtitle="Pick 2 to 4 paths. This comparison uses your profile and the role catalog, with no AI call." />
        {roles.loading && <Spinner />}
        {roles.error && <ErrorState error={roles.error} onRetry={roles.reload} compact />}
        <div className="flex flex-wrap gap-2">
          {(roles.data?.roles || []).map((r) => {
            const on = picked.includes(r.id);
            return <button key={r.id} type="button" aria-pressed={on} onClick={() => toggle(r.id)} className={clsx('rounded-full border px-3.5 py-1.5 text-sm font-medium transition', on ? 'border-primary bg-primary text-white' : 'border-line bg-surface-2 text-muted hover:border-primary/60 hover:text-ink')}>{r.title}</button>;
          })}
        </div>
        <div className="mt-4 flex items-center gap-3"><Button onClick={go} loading={loading} disabled={picked.length < 2}>Compare {picked.length ? `(${picked.length})` : ''}</Button><span className="text-xs text-muted">{picked.length < 2 ? 'Select at least two.' : picked.length === 4 ? 'Maximum of four selected.' : ''}</span></div>
        {error && <ErrorState error={error} compact className="mt-4" />}
      </Card>

      {result && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-line"><th className="py-2 pr-4 text-xs font-semibold uppercase text-muted">&nbsp;</th>{result.items.map((i) => <th key={i.id} className="px-3 py-2 font-semibold text-ink">{i.title}</th>)}</tr></thead>
            <tbody className="[&_td]:px-3 [&_td]:py-3 [&_th]:py-3 [&_th]:pr-4 [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted [&_tr]:border-b [&_tr]:border-line/60 align-top">
              <tr><th>Summary</th>{result.items.map((i) => <td key={i.id} className="text-muted">{i.summary}</td>)}</tr>
              <tr><th>Your skill coverage</th>{result.items.map((i) => <td key={i.id}><span className="font-semibold text-ink">{i.skillCoverage}%</span><span className="block text-xs text-muted">{i.counts.have} have · {i.counts.improve} to improve · {i.counts.missing} missing</span></td>)}</tr>
              <tr><th>Interest match</th>{result.items.map((i) => <td key={i.id}><Badge tone={{ high: 'success', medium: 'primary', low: 'warning', unknown: 'neutral' }[i.interestMatch]}>{titleCase(i.interestMatch)}</Badge></td>)}</tr>
              <tr><th>Difficulty</th>{result.items.map((i) => <td key={i.id}>{i.difficulty} / 5</td>)}</tr>
              <tr><th>Typical time (estimate)</th>{result.items.map((i) => <td key={i.id}>{i.estimatedWeeks.typical.min} to {i.estimatedWeeks.typical.max} weeks</td>)}</tr>
              <tr><th>Rough time for you</th>{result.items.map((i) => <td key={i.id}>About {i.estimatedWeeks.forYou} weeks</td>)}</tr>
              <tr><th>Critical skills you still need</th>{result.items.map((i) => <td key={i.id}>{i.criticalGaps.length ? <div className="flex flex-wrap gap-1">{i.criticalGaps.map((g) => <Badge key={g} tone="danger">{g}</Badge>)}</div> : <span className="text-success">None</span>}</td>)}</tr>
            </tbody>
          </table>
          <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-muted">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------ chat ------------------------------ */

const STARTERS = ['What should I learn first for my target role?', 'Explain my current roadmap week in simple terms', 'How can I stand out when applying for internships?', 'I feel stuck. How do I stay motivated?'];

function Chat() {
  const toast = useToast();
  const convs = useFetch(() => get('/chat/conversations', { limit: 30 }), []);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [lastText, setLastText] = useState('');
  const [loadingConv, setLoadingConv] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, sending]);

  const open = async (id) => {
    setActiveId(id); setSendError(null); setLoadingConv(true);
    try { const { conversation } = await get(`/chat/conversations/${id}`); setMessages(conversation.messages); }
    catch (e) { toast.error(parseError(e).message); } finally { setLoadingConv(false); }
  };
  const fresh = () => { setActiveId(null); setMessages([]); setSendError(null); setText(''); };

  const send = async (content) => {
    const msg = (content ?? text).trim();
    if (!msg || sending) return;
    setSending(true); setSendError(null); setLastText(msg);
    const optimistic = { role: 'user', content: msg, createdAt: new Date().toISOString(), pending: true };
    setMessages((m) => [...m, optimistic]);
    setText('');
    try {
      const out = await post('/chat/send', { content: msg, ...(activeId ? { conversationId: activeId } : {}) });
      setMessages((m) => [...m.filter((x) => !x.pending), ...out.messages]);
      if (!activeId) setActiveId(out.conversation.id);
      convs.refresh();
    } catch (e) {
      setMessages((m) => m.filter((x) => !x.pending));
      setSendError(parseError(e)); setText(msg);
    } finally { setSending(false); }
  };

  const remove = async () => {
    try { await del(`/chat/conversations/${toDelete.id}`); if (toDelete.id === activeId) fresh(); convs.refresh(); toast.success('Conversation deleted'); }
    catch (e) { toast.error(parseError(e).message); }
    setToDelete(null);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <Card className="max-h-[70vh] overflow-y-auto !p-3">
        <Button className="mb-3 w-full" variant="secondary" icon={Plus} onClick={fresh}>New chat</Button>
        {convs.loading && <Spinner />}
        {convs.data?.items.length === 0 && <p className="px-2 text-xs text-muted">Your conversations will appear here.</p>}
        <ul className="space-y-1">
          {(convs.data?.items || []).map((c) => (
            <li key={c.id} className={clsx('group flex items-center gap-1 rounded-lg', c.id === activeId && 'bg-primary/10')}>
              <button className="min-w-0 flex-1 truncate px-2 py-2 text-left text-sm text-ink hover:text-primary" onClick={() => open(c.id)}>{c.title}</button>
              <button aria-label={`Delete conversation ${c.title}`} className="p-1.5 text-muted opacity-0 transition hover:text-danger focus:opacity-100 group-hover:opacity-100" onClick={() => setToDelete(c)}><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="flex h-[70vh] flex-col !p-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3"><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-gradient text-white"><Bot className="h-4 w-4" /></span><div><p className="text-sm font-semibold text-ink">CareerPilot Assistant</p><p className="text-xs text-muted">Knows your profile, roadmap and progress. AI can make mistakes, so double-check important details.</p></div></div>
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
          {loadingConv && <Spinner />}
          {!loadingConv && messages.length === 0 && (
            <div className="grid h-full place-items-center text-center"><div><p className="font-semibold text-ink">How can I help with your career today?</p><div className="mt-4 flex flex-wrap justify-center gap-2">{STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs text-muted transition hover:border-primary/60 hover:text-ink">{s}</button>)}</div></div></div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={clsx('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
              <span className={clsx('grid h-8 w-8 shrink-0 place-items-center rounded-full', m.role === 'user' ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary')}>{m.role === 'user' ? <UserIcon className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</span>
              <div className={clsx('max-w-[85%] rounded-2xl px-4 py-2.5', m.role === 'user' ? 'bg-primary text-white' : 'border border-line bg-surface-2 text-ink', m.pending && 'opacity-70')}>
                {m.role === 'user' ? <p className="whitespace-pre-wrap text-sm">{m.content}</p> : <Markdown>{m.content}</Markdown>}
              </div>
            </div>
          ))}
          {sending && <div className="flex items-center gap-2 text-sm text-muted"><Spinner className="h-4 w-4" />Thinking…</div>}
          {sendError && <ErrorState error={sendError} onRetry={() => send(lastText)} compact />}
          <div ref={endRef} />
        </div>
        <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <Textarea aria-label="Message" rows={1} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Ask anything about your career path… (Enter to send)" className="max-h-32 min-h-[44px] flex-1 resize-none" />
          <Button type="submit" icon={Send} loading={sending} disabled={!text.trim()} aria-label="Send message">Send</Button>
        </form>
      </Card>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete conversation?" message={`"${toDelete?.title}" will be permanently deleted.`} confirmLabel="Delete" />
    </div>
  );
}
