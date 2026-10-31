import { useRef, useState } from 'react';
import { FileText, Globe, Trash2, Upload } from 'lucide-react';
import clsx from 'clsx';
import { PageHeader, Badge, AIBadge, Ring, ProgressBar, Tabs } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AIButton } from '../../components/ui/AIButton';
import { Field, Input, Select, Textarea } from '../../components/ui/Form';
import { ErrorState, Notice, SkeletonCards } from '../../components/ui/Feedback';
import { ConfirmDialog } from '../../components/ui/Modal';
import { AIStatusNotice } from '../../components/shared/AIStatusNotice';
import { useFetch } from '../../hooks/useFetch';
import { useAction } from '../../hooks/useAction';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { del, get, post, parseError } from '../../lib/api';
import { longDate, titleCase } from '../../lib/format';

const MAX_MB = 5;
const scoreTone = (n) => (n >= 75 ? 'success' : n >= 55 ? 'primary' : n >= 40 ? 'warning' : 'danger');

export default function Resume() {
  useDocumentTitle('Resume Analyzer');
  const [mode, setMode] = useState('resume');
  const [result, setResult] = useState(null);
  const history = useFetch(() => get('/resume', { limit: 8 }), []);
  const roles = useFetch(() => get('/meta/roles'), []);
  const profile = useFetch(() => get('/profile'), []);
  const [toDelete, setToDelete] = useState(null);
  const toast = useToast();
  const defaultRole = profile.data?.profile?.targetRole || '';

  const done = (analysis) => { setResult(analysis); history.refresh(); toast.success('Analysis ready'); };
  const open = async (id) => { try { const { analysis } = await get(`/resume/${id}`); setResult(analysis); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { toast.error(parseError(e).message); } };
  const remove = async () => { try { await del(`/resume/${toDelete.id}`); if (result?.id === toDelete.id) setResult(null); history.refresh(); toast.success('Deleted'); } catch (e) { toast.error(parseError(e).message); } setToDelete(null); };

  return (
    <div>
      <PageHeader title="Resume and Portfolio Analyzer" description="Get specific, honest feedback on your resume or portfolio for a target role." badge={<AIBadge />} />
      <AIStatusNotice />
      <Notice className="mb-6">Scores are AI feedback on the content you provide. They are not an applicant tracking score and do not predict whether an employer will respond.</Notice>

      <Tabs className="mb-5 w-fit" value={mode} onChange={setMode} tabs={[{ value: 'resume', label: 'Resume', icon: FileText }, { value: 'portfolio', label: 'Portfolio', icon: Globe }]} />
      <Card className="mb-6">
        {mode === 'resume' ? <ResumeForm roles={roles.data?.roles} defaultRole={defaultRole} onDone={done} /> : <PortfolioForm roles={roles.data?.roles} defaultRole={defaultRole} onDone={done} />}
      </Card>

      {result && (result.kind === 'portfolio' ? <PortfolioResult a={result} /> : <ResumeResult a={result} roles={roles.data?.roles} onDone={done} />)}

      <Card className="mt-6">
        <CardHeader title="Previous analyses" />
        {history.loading && <SkeletonCards count={2} className="h-12" />}
        {history.error && <ErrorState error={history.error} onRetry={history.reload} compact />}
        {history.data?.items.length === 0 && <p className="text-sm text-muted">Nothing here yet. Your analyses will be listed so you can track improvement.</p>}
        <ul className="divide-y divide-line">
          {(history.data?.items || []).map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-3 text-sm">
              <button className="min-w-0 flex-1 text-left" onClick={() => open(x.id)}><span className="block truncate font-medium text-ink hover:text-primary">{titleCase(x.kind)} · {x.role}{x.fileName ? ` · ${x.fileName}` : x.portfolioUrl ? ` · ${x.portfolioUrl}` : ''}</span><span className="text-xs text-muted">{longDate(x.createdAt)}</span></button>
              <Badge tone={scoreTone(x.score)}>{x.score}</Badge>
              <button aria-label="Delete analysis" className="text-muted hover:text-danger" onClick={() => setToDelete(x)}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      </Card>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} title="Delete this analysis?" message="The analysis and any stored resume text will be permanently deleted." confirmLabel="Delete" />
    </div>
  );
}

function RoleSelect({ roles = [], value, onChange }) {
  const exists = roles.some((r) => r.title === value);
  return (
    <Field label="Target role" required>
      {(p) => (
        <Select {...p} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select a role…</option>
          {value && !exists && <option value={value}>{value}</option>}
          {roles.map((r) => <option key={r.id} value={r.title}>{r.title}</option>)}
        </Select>
      )}
    </Field>
  );
}

function ResumeForm({ roles, defaultRole, onDone }) {
  const [role, setRole] = useState('');
  const [method, setMethod] = useState('file');
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState('');
  const inputRef = useRef(null);
  const effectiveRole = role || defaultRole;

  const pick = (f) => {
    setFileError('');
    if (!f) return setFile(null);
    if (!/\.(pdf|txt)$/i.test(f.name)) { setFile(null); return setFileError('Please choose a PDF or .txt file.'); }
    if (f.size > MAX_MB * 1024 * 1024) { setFile(null); return setFileError(`That file is larger than ${MAX_MB} MB.`); }
    return setFile(f);
  };
  const [run, { loading, error, reset }] = useAction(async () => {
    let out;
    if (method === 'file') {
      const fd = new FormData();
      fd.append('role', effectiveRole);
      fd.append('file', file);
      out = await post('/resume/analyze', fd);
    } else out = await post('/resume/analyze-text', { role: effectiveRole, text });
    onDone(out.analysis);
  });
  const ready = effectiveRole && (method === 'file' ? !!file : text.trim().length >= 150);

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2"><RoleSelect roles={roles} value={effectiveRole} onChange={setRole} />
        <Field label="How do you want to add it?">{(p) => <Select {...p} value={method} onChange={(e) => { setMethod(e.target.value); reset(); }}><option value="file">Upload PDF or .txt</option><option value="text">Paste text</option></Select>}</Field></div>
      {method === 'file' ? (
        <div className="mt-4">
          <button type="button" onClick={() => inputRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}
            className={clsx('flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition hover:border-primary/60', file ? 'border-primary/60 bg-primary/5' : 'border-line')}>
            <Upload className="mb-2 h-6 w-6 text-primary" /><span className="text-sm font-medium text-ink">{file ? file.name : 'Click to choose a file, or drop it here'}</span><span className="mt-1 text-xs text-muted">PDF or .txt, up to {MAX_MB} MB. Text-based PDFs only (not scans).</span>
          </button>
          <input ref={inputRef} type="file" accept=".pdf,.txt,application/pdf,text/plain" className="sr-only" aria-label="Resume file" onChange={(e) => pick(e.target.files?.[0])} />
          {fileError && <p role="alert" className="mt-2 text-sm text-danger">{fileError}</p>}
          <p className="mt-2 text-xs text-muted">Your file is read in memory to extract text and is never saved as a file.</p>
        </div>
      ) : (
        <Field className="mt-4" label="Resume text" hint="Paste at least a few lines (150+ characters).">{(p) => <Textarea {...p} rows={10} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
      )}
      {error && <ErrorState error={error} onRetry={run} compact className="mt-4" />}
      <AIButton className="mt-4" loading={loading} loadingText="Analysing your resume…" disabled={!ready} onClick={run}>Analyse resume</AIButton>
    </div>
  );
}

function PortfolioForm({ roles, defaultRole, onDone }) {
  const [role, setRole] = useState('');
  const [url, setUrl] = useState('');
  const [details, setDetails] = useState('');
  const effectiveRole = role || defaultRole;
  const [run, { loading, error }] = useAction(async () => {
    const out = await post('/resume/portfolio', { role: effectiveRole, ...(url.trim() ? { url: url.trim() } : {}), ...(details.trim() ? { details: details.trim() } : {}) });
    onDone({ ...out.analysis, basedOn: out.basedOn });
  });
  const ready = effectiveRole && (url.trim() || details.trim().length >= 40);
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2"><RoleSelect roles={roles} value={effectiveRole} onChange={setRole} />
        <Field label="Portfolio URL (optional)" hint="Public sites only (http or https).">{(p) => <Input {...p} type="url" maxLength={300} placeholder="https://yourname.dev" value={url} onChange={(e) => setUrl(e.target.value)} />}</Field></div>
      <Field className="mt-4" label="Describe your projects (optional if you gave a URL)" hint="We can only read public pages. If your site is a single-page app, describe your projects here for better feedback.">{(p) => <Textarea {...p} rows={5} maxLength={6000} value={details} onChange={(e) => setDetails(e.target.value)} />}</Field>
      {error && <ErrorState error={error} onRetry={run} compact className="mt-4" />}
      <AIButton className="mt-4" loading={loading} loadingText="Analysing your portfolio…" disabled={!ready} onClick={run}>Analyse portfolio</AIButton>
    </div>
  );
}

const Chips = ({ title, items, tone }) => items?.length ? <div><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4><div className="flex flex-wrap gap-1.5">{items.map((x) => <Badge key={x} tone={tone}>{x}</Badge>)}</div></div> : null;
const Bullets = ({ title, items }) => items?.length ? <div><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4><ul className="list-disc space-y-1 pl-5 text-sm text-ink">{items.map((x) => <li key={x}>{x}</li>)}</ul></div> : null;

function ResumeResult({ a, roles, onDone }) {
  const d = a.analysis;
  const [role, setRole] = useState(a.role);
  const [again, { loading, error }] = useAction(async () => { const out = await post(`/resume/${a.id}/reanalyze`, { role }); onDone(out.analysis); });
  return (
    <Card>
      <CardHeader icon={FileText} title={`Resume review for ${a.role}`} subtitle={`${a.fileName || ''} · ${longDate(a.createdAt)}`} />
      <div className="flex flex-wrap items-center gap-6">
        <Ring value={a.score} size={104} label="Overall score" sub="overall" />
        <div className="grid min-w-[220px] flex-1 gap-3">
          <ProgressBar value={d.clarityAndStructure.score} tone={scoreTone(d.clarityAndStructure.score)} label="Clarity and structure" showValue />
          <ProgressBar value={d.roleAlignment.score} tone={scoreTone(d.roleAlignment.score)} label="Alignment with role" showValue />
        </div>
      </div>
      <p className="mt-5 text-sm text-ink">{d.summary}</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <Bullets title="Strengths" items={d.strengths} />
        <Bullets title="Missing sections" items={d.missingSections} />
        <Chips title="Skills found" items={d.extracted.skills} tone="success" />
        <Chips title="Skills to add or build for this role" items={d.missingSkills} tone="warning" />
        <Chips title="Useful keywords" items={d.extracted.keywords} tone="accent" />
        <Bullets title="Highlight these" items={d.highlightSuggestions} />
      </div>
      {d.clarityAndStructure.notes && <p className="mt-5 text-sm text-muted"><span className="font-medium text-ink">Structure: </span>{d.clarityAndStructure.notes}</p>}
      {d.roleAlignment.notes && <p className="mt-2 text-sm text-muted"><span className="font-medium text-ink">Role fit: </span>{d.roleAlignment.notes}</p>}
      {d.improvements.length > 0 && (
        <div className="mt-5"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Improvements</h4>
          <ul className="space-y-2">{d.improvements.map((x) => <li key={x.area + x.suggestion} className="rounded-xl border border-line bg-surface-2/40 p-3 text-sm"><span className="font-semibold text-ink">{x.area}</span>{x.issue && <p className="text-muted">{x.issue}</p>}<p className="text-ink">{x.suggestion}</p></li>)}</ul></div>
      )}
      <div className="mt-5 grid gap-6 md:grid-cols-2"><Bullets title="Project description tips" items={d.projectDescriptionTips} />
        {d.checklist.length > 0 && <div><h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Action checklist</h4><ul className="space-y-1 text-sm">{d.checklist.map((c) => <li key={c.text} className="flex items-start gap-2"><Badge tone={{ high: 'danger', medium: 'warning', low: 'neutral' }[c.priority]}>{c.priority}</Badge><span className="text-ink">{c.text}</span></li>)}</ul></div>}</div>
      <div className="mt-6 flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <div className="min-w-[200px]"><RoleSelect roles={roles} value={role} onChange={setRole} /></div>
        <AIButton variant="secondary" loading={loading} loadingText="Re-analysing…" onClick={again}>Re-analyse for this role</AIButton>
        {a.textChars === 0 && <span className="text-xs text-muted">The original text is no longer stored.</span>}
      </div>
      {error && <ErrorState error={error} onRetry={again} compact className="mt-3" />}
    </Card>
  );
}

function PortfolioResult({ a }) {
  const d = a.analysis;
  const fs = a.fetchStatus;
  return (
    <Card>
      <CardHeader icon={Globe} title={`Portfolio review for ${a.role}`} subtitle={a.portfolioUrl || 'Based on your description'} />
      {a.basedOn && <Notice className="mb-4">Feedback is based on: {a.basedOn}.</Notice>}
      {fs && fs.status !== 'ok' && fs.status !== 'not_applicable' && fs.note && <Notice tone="warn" className="mb-4">{fs.note}</Notice>}
      <div className="flex flex-wrap items-center gap-6"><Ring value={a.score} size={104} label="Portfolio score" sub="overall" /><div className="min-w-[220px] flex-1"><ProgressBar value={d.projectPresentation.score} tone={scoreTone(d.projectPresentation.score)} label="Project presentation" showValue />{d.projectPresentation.notes && <p className="mt-2 text-sm text-muted">{d.projectPresentation.notes}</p>}</div></div>
      <p className="mt-5 text-sm text-ink">{d.summary}</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <Chips title="Sections found" items={d.sectionsFound} tone="success" />
        <Chips title="Missing sections" items={d.missingSections} tone="warning" />
        <Chips title="Technologies shown" items={d.technologyCoverage.covered} tone="accent" />
        <Chips title="Technologies to demonstrate" items={d.technologyCoverage.missing} tone="warning" />
        <Bullets title="Improvements" items={d.improvements} />
        <Bullets title="Ideas to demonstrate skills" items={d.skillDemonstrationIdeas} />
      </div>
      {d.limitations && <p className="mt-5 text-xs text-muted">{d.limitations}</p>}
    </Card>
  );
}
