import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Plus, X } from 'lucide-react';
import { get } from '../../lib/api';

/** Single-choice chips (radio semantics). */
export function ChipSelect({ options, value, onChange, label, className }) {
  return (
    <div role="radiogroup" aria-label={label} className={clsx('flex flex-wrap gap-2', className)}>
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value;
        const text = typeof o === 'string' ? o : o.label;
        const on = value === v;
        return (
          <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange(v)}
            className={clsx('rounded-full border px-3.5 py-1.5 text-sm font-medium transition', on ? 'border-primary bg-primary text-white shadow-soft' : 'border-line bg-surface-2 text-muted hover:border-primary/60 hover:text-ink')}>
            {text}
          </button>
        );
      })}
    </div>
  );
}

/** Free-text tags (e.g. career interests) with optional suggestions. */
export function TagInput({ value = [], onChange, placeholder = 'Type and press Enter', suggestions = [], max = 15, label }) {
  const [text, setText] = useState('');
  const add = (raw) => {
    const t = raw.trim();
    if (!t || value.some((v) => v.toLowerCase() === t.toLowerCase()) || value.length >= max) return;
    onChange([...value, t.slice(0, 60)]);
    setText('');
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-surface-2/60 p-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-sm text-ink">
            {t}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== t))} aria-label={`Remove ${t}`} className="text-muted hover:text-danger"><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
        <input
          aria-label={label || placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(text); }
            if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => add(text)}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm text-ink outline-none placeholder:text-muted/70"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.filter((s) => !value.includes(s)).slice(0, 8).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="chip hover:border-primary/60 hover:text-ink"><Plus className="h-3 w-3" />{s}</button>
          ))}
        </div>
      )}
    </div>
  );
}

const LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];

/** Skills with a self-assessed level, plus autocomplete from the server's canonical skill list. */
export function SkillPicker({ value = [], onChange, max = 60 }) {
  const [text, setText] = useState('');
  const [options, setOptions] = useState([]);
  const timer = useRef();

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      get('/profile/skill-suggestions', { q: text }).then((d) => setOptions(d.skills || [])).catch(() => setOptions([]));
    }, 180);
    return () => clearTimeout(timer.current);
  }, [text]);

  const add = (name) => {
    const n = name.trim();
    if (!n || value.length >= max || value.some((s) => s.name.toLowerCase() === n.toLowerCase())) return;
    onChange([...value, { name: n.slice(0, 60), level: 'beginner' }]);
    setText('');
  };

  return (
    <div>
      <div className="flex gap-2">
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search or type a skill (e.g. React, Python, SQL)" aria-label="Add a skill"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(text); } }} />
        <button type="button" className="btn-secondary shrink-0" onClick={() => add(text)} disabled={!text.trim()}><Plus className="h-4 w-4" />Add</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Skill suggestions">
        {options.filter((o) => !value.some((s) => s.name.toLowerCase() === o.toLowerCase())).slice(0, 10).map((o) => (
          <button key={o} type="button" onClick={() => add(o)} className="chip hover:border-primary/60 hover:text-ink"><Plus className="h-3 w-3" />{o}</button>
        ))}
      </div>
      {value.length > 0 && (
        <ul className="mt-4 space-y-2">
          {value.map((s, i) => (
            <li key={s.name} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2/50 px-3 py-2">
              <span className="min-w-[6rem] flex-1 text-sm font-medium text-ink">{s.name}</span>
              <div role="radiogroup" aria-label={`${s.name} level`} className="flex gap-1">
                {LEVELS.map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={s.level === v}
                    onClick={() => onChange(value.map((x, j) => (j === i ? { ...x, level: v } : x)))}
                    className={clsx('rounded-lg px-2.5 py-1 text-xs font-medium transition', s.level === v ? 'bg-primary text-white' : 'bg-line/50 text-muted hover:text-ink')}>{l}</button>
                ))}
              </div>
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-muted hover:text-danger" aria-label={`Remove ${s.name}`}><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">Levels are your own self-assessment. They are not verified.</p>
    </div>
  );
}
