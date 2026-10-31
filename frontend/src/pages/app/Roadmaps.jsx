import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Map, Plus, Sparkles } from 'lucide-react';
import { PageHeader, ProgressBar, Badge, AIBadge, Pagination } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Select, Input, Textarea } from '../../components/ui/Form';
import { EmptyState, ErrorState, SkeletonCards, Notice } from '../../components/ui/Feedback';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { get, post } from '../../lib/api';
import { longDate, titleCase } from '../../lib/format';

export default function Roadmaps() {
  useDocumentTitle('Learning Roadmap');
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const list = useFetch(() => get('/roadmaps', { page, limit: 12 }), [page]);
  const roles = useFetch(() => get('/meta/roles'), []);
  const profile = useFetch(() => get('/profile'), []);

  const [role, setRole] = useState(params.get('role') || '');
  const [custom, setCustom] = useState('');
  const [notes, setNotes] = useState('');
  const [showForm, setShowForm] = useState(!!params.get('role'));
  const recommendationId = params.get('rec') || undefined;
  const [conflict, setConflict] = useState(null);

  // Default the role to the profile's target role once known.
  useEffect(() => {
    if (!role && profile.data?.profile?.targetRole) setRole(profile.data.profile.targetRole);
  }, [profile.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const roleName = role === '__custom' ? custom.trim() : role;
  const [generate, { loading, error, reset }] = useAction(async (force = false) => {
    setConflict(null);
    try {
      const out = await post('/roadmaps/generate', { role: roleName, ...(notes.trim() ? { notes: notes.trim() } : {}), ...(recommendationId ? { recommendationId } : {}), ...(force ? { force: true } : {}) });
      toast.success('Your roadmap is ready!');
      navigate(`/app/roadmap/${out.roadmap.id}`);
    } catch (e) {
      if (e?.response?.data?.error?.code === 'ROADMAP_EXISTS' || e?.response?.data?.code === 'ROADMAP_EXISTS') { setConflict(e.response.data.error?.message || e.response.data.message); return; }
      throw e;
    }
  });
  const existing = list.data?.items?.find((r) => r.status === 'active' || r.status === 'paused');

  return (
    <div>
      <PageHeader title="Learning Roadmap" description="A week-by-week plan to reach your target role. It adapts as you progress." badge={<AIBadge />}
        actions={<Button icon={Plus} onClick={() => setShowForm((s) => !s)}>{showForm ? 'Close' : 'New roadmap'}</Button>} />
      <AIStatusNotice />

      {(showForm || (list.data && list.data.items.length === 0)) && (
        <Card className="mb-6">
          <CardHeader icon={Sparkles} title="Generate a roadmap" subtitle="Tailored to your skills, time and goal. This takes up to a minute." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target role" required>
              {(p) => (
                <Select {...p} value={role} onChange={(e) => { setRole(e.target.value); reset(); setConflict(null); }}>
                  <option value="">Select a role…</option>
                  {(roles.data?.roles || []).map((r) => <option key={r.id} value={r.title}>{r.title}</option>)}
                  {role && !(roles.data?.roles || []).some((r) => r.title === role) && role !== '__custom' && <option value={role}>{role}</option>}
                  <option value="__custom">Other…</option>
                </Select>
              )}
            </Field>
            {role === '__custom' && <Field label="Custom role">{(p) => <Input {...p} value={custom} maxLength={80} onChange={(e) => setCustom(e.target.value)} />}</Field>}
            <Field label="Notes for the planner (optional)" className="sm:col-span-2" hint="e.g. I only have weekends, I want to focus on projects early.">{(p) => <Textarea {...p} rows={2} maxLength={800} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
          </div>
          {conflict && (
            <Notice tone="warn" className="mt-4">
              {conflict}
              <div className="mt-3 flex flex-wrap gap-2">
                {existing && <Button size="sm" to={`/app/roadmap/${existing.id}?adapt=1`}>Adapt existing roadmap</Button>}
                <Button size="sm" variant="secondary" onClick={() => generate(true)} loading={loading}>Create another anyway</Button>
              </div>
            </Notice>
          )}
          {error && <ErrorState error={error} onRetry={() => generate()} compact className="mt-4" />}
          <div className="mt-4"><AIButton onClick={() => generate()} loading={loading} disabled={roleName.length < 2}>Generate roadmap</AIButton></div>
        </Card>
      )}

      {list.loading && <SkeletonCards count={3} />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && list.data.items.length === 0 && !showForm && <EmptyState icon={Map} title="No roadmaps yet" description="Generate your first roadmap above." />}
      <div className="grid gap-4 md:grid-cols-2">
        {(list.data?.items || []).map((r) => (
          <Link key={r.id} to={`/app/roadmap/${r.id}`} className="card block p-5 transition hover:-translate-y-0.5 hover:border-primary/60">
            <div className="flex items-start justify-between gap-2"><h3 className="font-semibold text-ink">{r.title}</h3><Badge tone={{ active: 'success', paused: 'warning', completed: 'primary', archived: 'neutral' }[r.status]}>{titleCase(r.status)}</Badge></div>
            <p className="mt-1 text-sm text-muted">{r.role} · {r.totalWeeks} weeks</p>
            <ProgressBar className="mt-4" value={r.progress.percent} showValue label={`${r.progress.doneTasks} of ${r.progress.totalTasks} tasks`} />
            <p className="mt-3 text-xs text-muted">Started {longDate(r.startedAt)}</p>
          </Link>
        ))}
      </div>
      <Pagination meta={list.data?.meta} onPage={setPage} />
    </div>
  );
}
