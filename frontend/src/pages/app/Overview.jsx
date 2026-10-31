import { Link } from 'react-router-dom';
import { ArrowRight, Award, BriefcaseBusiness, CheckCircle2, Clock, Compass, Flame, FolderKanban, Map, Mic, Radar, Sparkles, Target, UserCircle } from 'lucide-react';
import { PageHeader, ProgressBar, Ring, StatTile, Badge } from '../../components/ui/Display';
import { Card, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, PageSkeleton } from '../../components/ui/Feedback';
import { SuggestionCard } from '../../components/shared/SuggestionCard';
import { useFetch } from '../../hooks/useFetch';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useAuth } from '../../context/AuthContext';
import { get } from '../../lib/api';
import { titleCase, timeAgo } from '../../lib/format';

export default function Overview() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const { data: d, loading, error, reload, refresh } = useFetch(() => get('/dashboard'), []);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const first = (user?.name || '').split(' ')[0];
  const rm = d.roadmap;
  const hasGoal = !!d.goal?.targetRole;

  return (
    <div>
      <PageHeader title={`Welcome back${first ? `, ${first}` : ''}`} description={hasGoal ? `Your goal: ${d.goal.targetRole}. Here is where you stand today.` : 'Set a target role or ask the AI Career Advisor to suggest one.'} />

      {d.profileCompleteness.percent < 100 && (
        <Card className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Ring value={d.profileCompleteness.percent} size={72} stroke={8} label="Profile completeness" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">Complete your profile for better guidance</p>
            <p className="text-sm text-muted">Still missing: {d.profileCompleteness.missing.join(', ')}.</p>
          </div>
          <Button to="/app/profile" variant="secondary" icon={UserCircle}>Update profile</Button>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={CheckCircle2} label="Tasks completed" value={d.totals.tasksDone} tone="success" />
        <StatTile icon={Clock} label="Hours studied" value={d.totals.hours} tone="accent" />
        <StatTile icon={Flame} label="Current streak" value={`${d.streak.current} day${d.streak.current === 1 ? '' : 's'}`} hint={d.streak.longest ? `Longest: ${d.streak.longest}` : undefined} tone="warning" />
        <StatTile icon={Award} label="Achievements" value={d.totals.achievements} tone="primary" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader icon={Map} title="Learning roadmap" action={rm && <Button to={`/app/roadmap/${rm.id}`} variant="ghost" size="sm">Open<ArrowRight className="h-4 w-4" /></Button>} />
            {!rm ? (
              <EmptyState icon={Map} title="No roadmap yet" description="Generate a week-by-week plan for your target role." action={<Button to="/app/roadmap" icon={Sparkles}>Create a roadmap</Button>} />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-ink">{rm.title}</h3><Badge tone={rm.status === 'paused' ? 'warning' : 'success'}>{titleCase(rm.status)}</Badge></div>
                <ProgressBar className="mt-3" value={rm.progress.percent} showValue label={`${rm.progress.doneTasks} of ${rm.progress.totalTasks} tasks`} />
                <p className="mt-2 text-xs text-muted">Week {rm.currentWeek} of {rm.totalWeeks}{rm.currentStage ? ` · ${rm.currentStage} stage` : ''}{rm.nextMilestone ? ` · Next milestone: ${rm.nextMilestone.title}` : ''}</p>
                <h4 className="mb-2 mt-5 text-sm font-semibold text-ink">Up next</h4>
                {d.upcoming.length === 0 ? <p className="text-sm text-muted">Every task is done. Nice work!</p> : (
                  <ul className="space-y-2">
                    {d.upcoming.map((t) => (
                      <li key={t.id}><Link to={`/app/roadmap/${rm.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-sm transition hover:border-primary/50">
                        <span className="min-w-0 truncate text-ink">{t.title}</span><span className="shrink-0 text-xs text-muted">Wk {t.week} · {t.estimatedHours} h</span>
                      </Link></li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>

          <Card>
            <CardHeader icon={Sparkles} title="Suggestions for you" subtitle="Generated from your activity. Accept, save or dismiss." />
            {d.suggestions.length === 0 ? (
              <EmptyState title="No suggestions right now" description="As you complete tasks and practise, tailored next steps will appear here." />
            ) : (
              <div className="space-y-3">{d.suggestions.map((s) => <SuggestionCard key={s.id} suggestion={s} onChange={() => refresh()} />)}</div>
            )}
          </Card>

          <Card>
            <CardHeader icon={Compass} title="Recommended careers" action={<Button to="/app/advisor" variant="ghost" size="sm">Advisor<ArrowRight className="h-4 w-4" /></Button>} />
            {!d.careers ? (
              <EmptyState icon={Compass} title="No recommendations yet" description="Ask the AI Career Advisor to match careers to your profile." action={<Button to="/app/advisor" icon={Sparkles}>Get recommendations</Button>} />
            ) : (
              <ul className="space-y-3">
                {d.careers.items.map((c) => (
                  <li key={c.id} className="rounded-xl border border-line bg-surface-2/40 p-3">
                    <div className="flex items-center justify-between gap-2"><span className="font-semibold text-ink">{c.role}</span><Badge tone="primary">{titleCase(c.fitLevel)} fit</Badge></div>
                    <p className="mt-1 text-sm text-muted">{c.whyItSuits}{c.whyItSuits?.length >= 180 ? '…' : ''}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader icon={Target} title="This week" />
            <div className="space-y-4">
              <ProgressBar value={d.weeklyGoals.hours} max={d.weeklyGoals.goalHours} label={`Study hours: ${d.weeklyGoals.hours} of ${d.weeklyGoals.goalHours}`} tone="accent" />
              <ProgressBar value={d.weeklyGoals.tasks} max={d.weeklyGoals.goalTasks} label={`Tasks: ${d.weeklyGoals.tasks} of ${d.weeklyGoals.goalTasks}`} tone="success" />
            </div>
            <p className="mt-3 text-xs text-muted">Weekly goals can be changed in Settings.</p>
          </Card>

          <Card>
            <CardHeader icon={BriefcaseBusiness} title="Internship readiness" />
            {d.readiness.role ? (
              <div className="flex items-center gap-4">
                <Ring value={d.readiness.score} size={84} label="Readiness score" />
                <div><p className="font-semibold text-ink">{d.readiness.label}</p><p className="text-xs text-muted">For {d.readiness.role.title}. <Link to="/app/readiness" className="text-primary hover:underline">See breakdown</Link></p></div>
              </div>
            ) : <p className="text-sm text-muted">Choose a target role to see your readiness. <Link to="/app/profile" className="text-primary hover:underline">Set it now</Link></p>}
          </Card>

          <Card>
            <CardHeader icon={Radar} title="Skill gaps" action={<Link to="/app/skills" className="text-sm text-primary hover:underline">Details</Link>} />
            {!d.skills ? <p className="text-sm text-muted">Pick a target role to compare your skills against it.</p> : (
              <>
                <ProgressBar value={d.skills.coverage} showValue label={`Coverage for ${d.skills.role.title}`} />
                {d.skills.missing.length > 0 && <div className="mt-3"><p className="mb-1.5 text-xs font-semibold text-muted">Still to learn</p><div className="flex flex-wrap gap-1.5">{d.skills.missing.map((m) => <Badge key={m} tone="danger">{m}</Badge>)}</div></div>}
                {d.skills.improve.length > 0 && <div className="mt-3"><p className="mb-1.5 text-xs font-semibold text-muted">Worth strengthening</p><div className="flex flex-wrap gap-1.5">{d.skills.improve.map((m) => <Badge key={m} tone="warning">{m}</Badge>)}</div></div>}
              </>
            )}
          </Card>

          <Card>
            <CardHeader icon={FolderKanban} title="Projects" action={<Link to="/app/projects" className="text-sm text-primary hover:underline">All</Link>} />
            {d.projects.length === 0 ? <p className="text-sm text-muted">No projects yet. <Link to="/app/projects" className="text-primary hover:underline">Get recommendations</Link></p> : (
              <ul className="space-y-2">{d.projects.map((p) => <li key={p.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate text-ink">{p.title}</span><Badge>{titleCase(p.status)}</Badge></li>)}</ul>
            )}
          </Card>

          <Card>
            <CardHeader icon={Mic} title="Interview practice" action={<Link to="/app/interview" className="text-sm text-primary hover:underline">Practise</Link>} />
            {d.interview.answers === 0 ? <p className="text-sm text-muted">You have not practised yet. A short session builds confidence.</p> : (
              <div className="text-sm text-muted">
                <p><span className="font-semibold text-ink">{d.interview.answers}</span> answers · average <span className="font-semibold text-ink">{d.interview.avg ?? '-'}</span> · best <span className="font-semibold text-ink">{d.interview.best ?? '-'}</span></p>
                {d.interview.weakTopics.length > 0 && <p className="mt-2">Needs work: {d.interview.weakTopics.join(', ')}</p>}
              </div>
            )}
          </Card>

          {d.recentCompleted.length > 0 && (
            <Card>
              <CardHeader title="Recently completed" />
              <ul className="space-y-2 text-sm">{d.recentCompleted.map((t) => <li key={t._id || t.id} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span className="min-w-0"><span className="block truncate text-ink">{t.title}</span><span className="text-xs text-muted">{timeAgo(t.completedAt)}</span></span></li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
