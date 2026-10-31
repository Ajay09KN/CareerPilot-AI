import clsx from 'clsx';
import { Sparkles } from 'lucide-react';

export function Badge({ tone = 'neutral', children, className, icon: Icon }) {
  const tones = {
    neutral: 'border-line bg-surface-2 text-muted',
    primary: 'border-primary/40 bg-primary/10 text-primary',
    accent: 'border-accent/40 bg-accent/10 text-accent',
    success: 'border-success/40 bg-success/10 text-success',
    warning: 'border-warning/40 bg-warning/10 text-warning',
    danger: 'border-danger/40 bg-danger/10 text-danger',
  };
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>
      {Icon && <Icon className="h-3 w-3" aria-hidden="true" />}
      {children}
    </span>
  );
}

export const AIBadge = ({ children = 'AI' }) => <Badge tone="accent" icon={Sparkles}>{children}</Badge>;

export function ProgressBar({ value = 0, max = 100, label, tone = 'primary', className, showValue = false, size = 'md' }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  const fill = { primary: 'bg-brand-gradient', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', accent: 'bg-accent' }[tone];
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1 flex items-center justify-between text-xs text-muted">
          <span>{label}</span>
          {showValue && <span className="font-medium text-ink">{Math.round(pct)}%</span>}
        </div>
      )}
      <div className={clsx('overflow-hidden rounded-full bg-line/60', size === 'sm' ? 'h-1.5' : 'h-2.5')} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label || 'Progress'}>
        <div className={clsx('h-full rounded-full transition-all duration-700', fill)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Circular progress ring. */
export function Ring({ value = 0, size = 96, stroke = 9, label, sub }) {
  const pct = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label || 'Progress'}: ${Math.round(pct)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgb(var(--primary))" />
            <stop offset="1" stopColor="rgb(var(--accent))" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--line) / 0.6)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#ring-${size})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} style={{ transition: 'stroke-dashoffset .8s ease' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-display text-xl font-bold text-ink">{Math.round(pct)}%</div>
          {sub && <div className="-mt-0.5 text-[10px] uppercase tracking-wide text-muted">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

export function StatTile({ icon: Icon, label, value, hint, tone = 'primary', className }) {
  const tones = { primary: 'text-primary bg-primary/10', accent: 'text-accent bg-accent/10', success: 'text-success bg-success/10', warning: 'text-warning bg-warning/10' };
  return (
    <div className={clsx('card p-4', className)}>
      <div className="flex items-center gap-3">
        {Icon && <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', tones[tone])}><Icon className="h-5 w-5" aria-hidden="true" /></span>}
        <div className="min-w-0">
          <div className="truncate text-xs text-muted">{label}</div>
          <div className="font-display text-xl font-bold text-ink">{value}</div>
        </div>
      </div>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, description, actions, badge }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div role="tablist" className={clsx('flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-surface-2/60 p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={clsx('inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition', value === t.value ? 'bg-primary text-white shadow-soft' : 'text-muted hover:text-ink')}
        >
          {t.icon && <t.icon className="h-4 w-4" aria-hidden="true" />}
          {t.label}
          {t.count != null && <span className={clsx('rounded-full px-1.5 text-xs', value === t.value ? 'bg-white/25' : 'bg-line/70')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
      <button className="btn-secondary !min-h-[34px] !px-3" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
      <span className="text-muted">Page {meta.page} of {meta.pages}</span>
      <button className="btn-secondary !min-h-[34px] !px-3" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </nav>
  );
}
