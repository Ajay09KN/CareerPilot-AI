import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Check, Lightbulb, X } from 'lucide-react';
import { Badge, AIBadge } from '../ui/Display';
import { Button } from '../ui/Button';
import { post, patch } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { useAction } from '../../hooks/useAction';
import { titleCase, timeAgo } from '../../lib/format';

const ACCEPT_LABEL = { next_step: 'Go to roadmap', skill_gap: 'View skill gaps', roadmap_adaptation: 'Review roadmap', project: 'See projects', interview_practice: 'Practise now' };

/** Renders any Suggestion (automation or on-demand AI) with accept / save / dismiss actions. */
export function SuggestionCard({ suggestion, onChange }) {
  const [s, setS] = useState(suggestion);
  const toast = useToast();
  const navigate = useNavigate();
  const [respond, { loading }] = useAction(async (action) => {
    const out = await post(`/suggestions/${s.id}/respond`, { action });
    setS(out.suggestion);
    onChange?.(out.suggestion, action);
    if (out.result?.note) toast.info(out.result.note);
    else if (action === 'save') toast.success('Saved to your recommendations');
    else if (action === 'accept' && out.result?.task) toast.success('Practice task added to your roadmap');
    if (action === 'accept' && out.result?.redirect) navigate(out.result.redirect);
  });
  const open = s.status === 'new';

  return (
    <article className="rounded-xl border border-line bg-surface-2/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-warning/15 text-warning"><Lightbulb className="h-4 w-4" /></span>
        <h3 className="min-w-0 flex-1 text-sm font-semibold text-ink">{s.title}</h3>
        <AIBadge>Suggestion</AIBadge>
        {s.status !== 'new' && <Badge tone={s.status === 'dismissed' ? 'neutral' : 'success'}>{titleCase(s.status)}</Badge>}
      </div>
      {s.body && <p className="mt-2 text-sm text-muted">{s.body}</p>}
      <Details suggestion={s} onChange={setS} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {open && (
          <>
            <Button size="sm" icon={Check} loading={loading} onClick={() => respond('accept')}>{ACCEPT_LABEL[s.type] || 'Accept'}</Button>
            <Button size="sm" variant="secondary" icon={Bookmark} disabled={loading} onClick={() => respond('save')}>Save</Button>
            <Button size="sm" variant="ghost" icon={X} disabled={loading} onClick={() => respond('dismiss')}>Dismiss</Button>
          </>
        )}
        <span className="ml-auto text-xs text-muted">{timeAgo(s.createdAt)}</span>
      </div>
    </article>
  );
}

function Details({ suggestion: s, onChange }) {
  const p = s.payload || {};
  if (s.type === 'weekly_plan' && p.plan) {
    return (
      <div className="mt-3 space-y-2">
        <p className="text-xs text-muted">{p.totalHours} h planned of {p.availableHours} h available this week.</p>
        {p.plan.days.map((d) => (
          <div key={d.day} className="rounded-lg border border-line bg-surface px-3 py-2">
            <p className="text-xs font-semibold text-ink">{d.day}</p>
            {d.sessions.length === 0 ? <p className="text-xs text-muted">Rest day</p> : (
              <ul className="mt-1 space-y-0.5 text-xs text-muted">{d.sessions.map((x, i) => <li key={i}>{x.title} <span className="text-ink">({x.hours} h)</span></li>)}</ul>
            )}
          </div>
        ))}
        {p.plan.tips?.length > 0 && <ul className="list-disc pl-5 text-xs text-muted">{p.plan.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
      </div>
    );
  }
  if (s.type === 'progress_summary' && p.summary) {
    const x = p.summary;
    return (
      <div className="mt-3 space-y-3 text-sm">
        {x.achievements?.length > 0 && <Block title="What you achieved" items={x.achievements} />}
        {x.priorities?.length > 0 && <Block title="Priorities" items={x.priorities} />}
        {x.encouragement && <p className="text-muted">{x.encouragement}</p>}
      </div>
    );
  }
  if (s.type === 'internship_checklist' && p.items) {
    const toggle = async (i) => {
      const done = !p.items[i].done;
      const items = p.items.map((it, j) => (j === i ? { ...it, done } : it));
      onChange({ ...s, payload: { ...p, items } });
      try { await patch(`/suggestions/${s.id}/checklist/${i}`, { done }); } catch { onChange(s); }
    };
    return (
      <ul className="mt-3 space-y-1.5">
        {p.items.map((it, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input type="checkbox" checked={!!it.done} onChange={() => toggle(i)} className="mt-1 h-4 w-4 accent-primary" />
              <span className={it.done ? 'text-muted line-through' : 'text-ink'}>{it.text} <Badge className="ml-1">{titleCase(it.category)}</Badge></span>
            </label>
          </li>
        ))}
      </ul>
    );
  }
  return null;
}

function Block({ title, items }) {
  return <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</p><ul className="mt-1 list-disc pl-5 text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul></div>;
}
