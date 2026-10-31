import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, Pagination, Tabs } from '../../components/ui/Display';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, SkeletonCards } from '../../components/ui/Feedback';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, patch, post } from '../../lib/api';
import { timeAgo } from '../../lib/format';

export default function Notifications() {
  useDocumentTitle('Notifications');
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload, refresh } = useFetch(() => get('/notifications', { page, limit: 15, ...(tab === 'unread' ? { unread: 'true' } : {}) }), [tab, page]);
  const [markAll, { loading: marking }] = useAction(async () => { await post('/notifications/read-all'); await refresh(); });
  const [clear, { loading: clearing }] = useAction(async () => { await del('/notifications/read'); await refresh(); });
  const mark = async (n) => { if (!n.read) { await patch(`/notifications/${n.id}/read`); refresh(); } };
  const remove = async (n) => { await del(`/notifications/${n.id}`); refresh(); };

  return (
    <div>
      <PageHeader title="Notifications" description="Milestones, roadmap updates and suggestions from CareerPilot." actions={<>
        <Button variant="secondary" icon={CheckCheck} onClick={markAll} loading={marking} disabled={!data?.unread}>Mark all read</Button>
        <Button variant="ghost" icon={Trash2} onClick={clear} loading={clearing}>Clear read</Button>
      </>} />
      <Tabs className="mb-4 w-fit" value={tab} onChange={(v) => { setTab(v); setPage(1); }} tabs={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread', count: data?.unread || undefined }]} />
      {loading && <SkeletonCards count={4} className="h-16" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && data.items.length === 0 && <EmptyState icon={Bell} title={tab === 'unread' ? 'You are all caught up' : 'No notifications yet'} description="Complete tasks and milestones to see updates here." />}
      {data && data.items.length > 0 && (
        <Card className="divide-y divide-line !p-0">
          {data.items.map((n) => (
            <div key={n.id} className={clsx('flex items-start gap-3 px-4 py-3', !n.read && 'bg-primary/5')}>
              <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')} aria-label={n.read ? 'Read' : 'Unread'} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{n.title}</p>
                {n.message && <p className="text-sm text-muted">{n.message}</p>}
                <p className="mt-1 text-xs text-muted">{timeAgo(n.createdAt)}{n.link && <> · <Link to={n.link} onClick={() => mark(n)} className="font-medium text-primary hover:underline">Open</Link></>}</p>
              </div>
              {!n.read && <button className="text-xs text-muted hover:text-ink" onClick={() => mark(n)}>Mark read</button>}
              <button aria-label="Delete notification" className="text-muted hover:text-danger" onClick={() => remove(n)}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </Card>
      )}
      <Pagination meta={data?.meta} onPage={setPage} />
    </div>
  );
}
