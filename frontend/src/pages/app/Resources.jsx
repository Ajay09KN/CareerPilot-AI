import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, BookOpen, ExternalLink, Link2, Search } from 'lucide-react';
import { PageHeader, Badge, Pagination, Tabs } from '../../components/ui/Display';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Form';
import { EmptyState, ErrorState, Notice, SkeletonCards, Spinner } from '../../components/ui/Feedback';
import { Modal } from '../../components/ui/Modal';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, post } from '../../lib/api';
import { DIFFICULTY_STYLE, titleCase } from '../../lib/format';

export default function Resources() {
  useDocumentTitle('Learning Resources');
  const toast = useToast();
  const facets = useFetch(() => get('/resources/facets'), []);
  const [f, setF] = useState({ q: '', type: '', difficulty: '', role: '', topic: '', bookmarked: false });
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [attach, setAttach] = useState(null);

  useEffect(() => { const t = setTimeout(() => { setDebounced(f.q); setPage(1); }, 300); return () => clearTimeout(t); }, [f.q]);
  const query = { page, limit: 18, ...(debounced.trim() ? { q: debounced.trim() } : {}), ...(f.type ? { type: f.type } : {}), ...(f.difficulty ? { difficulty: f.difficulty } : {}), ...(f.role ? { role: f.role } : {}), ...(f.topic ? { topic: f.topic } : {}), ...(f.bookmarked ? { bookmarked: 'true' } : {}) };
  const list = useFetch(() => get('/resources', query), [JSON.stringify(query)]);
  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setPage(1); };

  const toggle = async (r) => {
    try {
      if (r.bookmarked) await del(`/resources/${r.id}/bookmark`); else await post(`/resources/${r.id}/bookmark`, {});
      toast.success(r.bookmarked ? 'Bookmark removed' : 'Bookmarked');
      list.refresh();
    } catch (e) { toast.error(parseError(e).message); }
  };

  return (
    <div>
      <PageHeader title="Learning Resources" description="A curated catalog of documentation, courses and practice sites. Bookmark what you want to use and attach it to a roadmap task." />
      {facets.data?.notice && <Notice className="mb-5">{facets.data.notice}</Notice>}

      <Card className="mb-5">
        <div className="grid gap-3 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input aria-label="Search resources" className="!pl-9" placeholder="Search topics, tools, titles…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} maxLength={80} /></div>
          <Select aria-label="Role" value={f.role} onChange={(e) => set({ role: e.target.value })}><option value="">All roles</option>{(facets.data?.roles || []).map((r) => <option key={r.value} value={r.value}>{r.label} ({r.count})</option>)}</Select>
          <Select aria-label="Type" value={f.type} onChange={(e) => set({ type: e.target.value })}><option value="">All types</option>{(facets.data?.types || []).map((r) => <option key={r.value} value={r.value}>{titleCase(r.value)} ({r.count})</option>)}</Select>
          <Select aria-label="Difficulty" value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="">Any level</option>{(facets.data?.difficulties || []).map((r) => <option key={r.value} value={r.value}>{titleCase(r.value)}</option>)}</Select>
          <Select aria-label="Topic" value={f.topic} onChange={(e) => set({ topic: e.target.value })}><option value="">All topics</option>{(facets.data?.topics || []).map((r) => <option key={r.value} value={r.value}>{r.value} ({r.count})</option>)}</Select>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Tabs value={f.bookmarked ? 'saved' : 'all'} onChange={(v) => set({ bookmarked: v === 'saved' })} tabs={[{ value: 'all', label: 'All resources' }, { value: 'saved', label: 'My bookmarks', icon: Bookmark }]} />
          {(f.q || f.type || f.difficulty || f.role || f.topic) && <Button variant="ghost" size="sm" onClick={() => { setF({ q: '', type: '', difficulty: '', role: '', topic: '', bookmarked: f.bookmarked }); setDebounced(''); setPage(1); }}>Clear filters</Button>}
        </div>
      </Card>

      {list.loading && <SkeletonCards count={6} className="h-40" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && list.data.items.length === 0 && <EmptyState icon={BookOpen} title={f.bookmarked ? 'No bookmarks yet' : 'No resources match'} description={f.bookmarked ? 'Bookmark resources to build your own reading list.' : 'Try fewer filters or a different search.'} />}
      {list.data && <p className="mb-3 text-xs text-muted" aria-live="polite">{list.data.meta.total} resource{list.data.meta.total === 1 ? '' : 's'}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(list.data?.items || []).map((r) => (
          <Card key={r.id} className="flex flex-col !p-4">
            <div className="flex items-start justify-between gap-2">
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 font-semibold text-ink hover:text-primary hover:underline">{r.title}<ExternalLink className="ml-1 inline h-3.5 w-3.5" /><span className="sr-only"> (opens in a new tab)</span></a>
              <button onClick={() => toggle(r)} aria-pressed={r.bookmarked} aria-label={r.bookmarked ? `Remove bookmark for ${r.title}` : `Bookmark ${r.title}`} className="shrink-0 text-muted hover:text-primary">{r.bookmarked ? <BookmarkCheck className="h-5 w-5 text-primary" /> : <Bookmark className="h-5 w-5" />}</button>
            </div>
            <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-muted">{r.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5"><Badge>{r.provider}</Badge><Badge>{titleCase(r.type)}</Badge><Badge className={DIFFICULTY_STYLE[r.difficulty]}>{titleCase(r.difficulty)}</Badge>{r.verification === 'verified' && <Badge tone="success">Link verified</Badge>}</div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="truncate text-xs text-muted">{r.technologies.slice(0, 3).join(' · ')}</span>
              {r.bookmarked && <Button size="sm" variant="ghost" icon={Link2} onClick={() => setAttach(r)}>{r.taskId ? 'Change task' : 'Attach to task'}</Button>}
            </div>
          </Card>
        ))}
      </div>
      <Pagination meta={list.data?.meta} onPage={setPage} />
      <AttachModal resource={attach} onClose={() => setAttach(null)} onDone={() => { setAttach(null); list.refresh(); }} />
    </div>
  );
}

function AttachModal({ resource, onClose, onDone }) {
  const toast = useToast();
  const [taskId, setTaskId] = useState('');
  const [busy, setBusy] = useState(false);
  const tasks = useFetch(async () => {
    const rms = await get('/roadmaps', { status: 'active', limit: 1 });
    if (!rms.items.length) return { roadmap: null, tasks: [] };
    const { roadmap } = await get(`/roadmaps/${rms.items[0].id}`);
    return { roadmap, tasks: roadmap.tasks.filter((t) => t.status !== 'done') };
  }, [resource?.id], { enabled: !!resource });
  useEffect(() => { setTaskId(resource?.taskId || ''); }, [resource]);

  const save = async () => {
    setBusy(true);
    try { await post(`/resources/${resource.id}/bookmark`, { taskId }); toast.success('Attached to task'); onDone(); }
    catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!resource} onClose={onClose} title="Attach to a roadmap task" size="md" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} loading={busy} disabled={!taskId}>Attach</Button></>}>
      {tasks.loading && <Spinner />}
      {tasks.error && <ErrorState error={tasks.error} onRetry={tasks.reload} compact />}
      {tasks.data && !tasks.data.roadmap && <p className="text-sm text-muted">You have no active roadmap. Create one first, then attach resources to its tasks.</p>}
      {tasks.data?.roadmap && (
        <div>
          <p className="mb-3 text-sm text-muted">Resource: <span className="font-medium text-ink">{resource?.title}</span> in <span className="font-medium text-ink">{tasks.data.roadmap.title}</span></p>
          <Select aria-label="Task" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">Select a task…</option>
            {tasks.data.tasks.map((t) => <option key={t.id} value={t.id}>Week {t.week}: {t.title}</option>)}
          </Select>
        </div>
      )}
    </Modal>
  );
}
