import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { get, post, patch } from '../../lib/api';
import { timeAgo } from '../../lib/format';

/** Bell with unread count and a dropdown of the latest notifications. Polls the cheap count endpoint. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  const loadCount = useCallback(() => get('/notifications/unread-count').then((d) => setUnread(d.unread)).catch(() => {}), []);
  useEffect(() => {
    loadCount();
    const t = setInterval(loadCount, 60000);
    const onFocus = () => loadCount();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [loadCount]);

  useEffect(() => {
    if (!open) return undefined;
    setLoading(true);
    get('/notifications', { limit: 6 }).then((d) => { setItems(d.items); setUnread(d.unread); }).catch(() => {}).finally(() => setLoading(false));
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const openItem = async (n) => {
    if (!n.read) {
      await patch(`/notifications/${n.id}/read`).catch(() => {});
      setUnread((u) => Math.max(0, u - 1));
      setItems((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };
  const markAll = async () => {
    await post('/notifications/read-all').catch(() => {});
    setUnread(0);
    setItems((l) => l.map((x) => ({ ...x, read: true })));
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface-2/70 text-ink transition hover:border-primary/60" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} aria-haspopup="true">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] animate-fade-up p-0" role="menu">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-sm font-semibold text-ink">Notifications</span>
            <button onClick={markAll} disabled={!unread} className="inline-flex items-center gap-1 text-xs font-medium text-primary disabled:opacity-40"><CheckCheck className="h-3.5 w-3.5" />Mark all read</button>
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {loading && <li className="px-4 py-6 text-center text-sm text-muted">Loading…</li>}
            {!loading && items.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">You're all caught up.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button onClick={() => openItem(n)} className="flex w-full gap-3 border-b border-line/60 px-4 py-3 text-left transition hover:bg-primary/10">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-line' : 'bg-accent'}`} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{n.title}</span>
                    {n.message && <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{n.message}</span>}
                    <span className="mt-1 block text-[11px] text-muted">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link to="/app/notifications" onClick={() => setOpen(false)} className="block px-4 py-3 text-center text-sm font-medium text-primary hover:bg-primary/10">View all notifications</Link>
        </div>
      )}
    </div>
  );
}
