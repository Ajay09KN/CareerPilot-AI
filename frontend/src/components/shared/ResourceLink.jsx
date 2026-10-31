import { ExternalLink } from 'lucide-react';
import { Badge } from '../ui/Display';
import { titleCase } from '../../lib/format';

/** A catalog resource. URLs always come from the curated catalog, never from AI output. */
export function ResourceLink({ resource: r, compact = false }) {
  return (
    <a href={r.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-3 rounded-xl border border-line bg-surface-2/40 p-3 transition hover:border-primary/50">
      <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink group-hover:underline">{r.title}<span className="sr-only"> (opens in a new tab)</span></span>
        {!compact && r.description && <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{r.description}</span>}
        <span className="mt-1.5 flex flex-wrap gap-1.5">
          {r.provider && <Badge>{r.provider}</Badge>}
          {r.type && <Badge>{titleCase(r.type)}</Badge>}
          {r.difficulty && <Badge tone="primary">{titleCase(r.difficulty)}</Badge>}
        </span>
      </span>
    </a>
  );
}
