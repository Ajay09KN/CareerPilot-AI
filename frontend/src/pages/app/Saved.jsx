import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Compass, FolderKanban, Lightbulb, Map, BookOpen, Pencil, Trash2 } from 'lucide-react';
import { PageHeader, Badge, Pagination, Tabs } from '../../components/ui/Display';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Form';
import { EmptyState, ErrorState, SkeletonCards } from '../../components/ui/Feedback';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, parseError, patch } from '../../lib/api';
import { longDate, titleCase } from '../../lib/format';

const KIND = { career: [Compass, 'Career', '/app/advisor'], project: [FolderKanban, 'Project', '/app/projects'], resource: [BookOpen, 'Resource', '/app/resources'], suggestion: [Lightbulb, 'Suggestion', '/app'], roadmap: [Map, 'Roadmap', '/app/roadmap'], other: [Bookmark, 'Other', null] };

export default function Saved() {
  useDocumentTitle('Saved Recommendations');
  const toast = useToast();
  const [kind, setKind] = useState('all');
  const [page, setPage] = useState(1);
  const list = useFetch(() => get('/saved', { page, limit: 12, ...(kind !== 'all' ? { kind } : {}) }), [kind, page]);
  const [toDelete, setToDelete] = useState(null);
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState('');

  const remove = async () => { try { await del(`/saved/${toDelete.id}`); toast.success('Removed'); list.refresh(); } catch (e) { toast.error(parseError(e).message); } setToDelete(null); };
  const [saveNote, { loading, error }] = useAction(async () => { await patch(`/saved/${editing.id}`, { note: note.trim() }); setEditing(null); toast.success('Note saved'); list.refresh(); });

  return (
    <div>
      <PageHeader title="Saved Recommendations" description="Careers, suggestions and ideas you bookmarked, with your own notes." />
      <Tabs className="mb-5 w-fit max-w-full" value={kind} onChange={(v) => { setKind(v); setPage(1); }} tabs={[{ value: 'all', label: 'All' }, ...['career', 'project', 'suggestion', 'roadmap', 'resource'].map((k) => ({ value: k, label: KIND[k][1] }))]} />
      {list.loading && <SkeletonCards count={3} className="h-28" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data?.items.length === 0 && <EmptyState icon={Bookmark} title="Nothing saved yet" description="Use the Save button on career recommendations and suggestions to keep them here." action={<Button to="/app/advisor" variant="secondary">Explore the Career Advisor</Button>} />}
      <div className="grid gap-4 md:grid-cols-2">
        {(list.data?.items || []).map((s) => {
          const [Icon, label, href] = KIND[s.kind] || KIND.other;
          return (
            <Card key={s.id}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Icon className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-ink">{s.title}</h3>
                  <div className="mt-1 flex items-center gap-2"><Badge>{label}</Badge><span className="text-xs text-muted">Saved {longDate(s.createdAt)}</span></div>
                </div>
              </div>
              {s.summary && <p className="mt-3 line-clamp-4 text-sm text-muted">{s.summary}</p>}
              {s.note && <p className="mt-3 rounded-lg border border-line bg-surface-2/50 p-2 text-sm text-ink"><span className="text-xs font-semibold text-muted">My note: </span>{s.note}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {href && <Button to={href} size="sm" variant="secondary">Open {label.toLowerCase()}s</Button>}
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => { setEditing(s); setNote(s.note || ''); }}>{s.note ? 'Edit note' : 'Add note'}</Button>
                <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setToDelete(s)} aria-label={`Remove ${s.title}`} />
              </div>
            </Card>
          );
        })}
      </div>
      <Pagination meta={list.data?.meta} onPage={setPage} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Remove from saved?" message={`"${toDelete?.title}" will be removed from your saved items.`} confirmLabel="Remove" />
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Your note" size="sm" footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button loading={loading} disabled={!note.trim()} onClick={saveNote}>Save note</Button></>}>
        <Textarea aria-label="Note" rows={4} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} data-autofocus />
        {error && <ErrorState error={error} compact className="mt-3" />}
      </Modal>
    </div>
  );
}
