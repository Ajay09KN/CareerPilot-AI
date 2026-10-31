import { Link } from 'react-router-dom';
import { ArrowRight, Bot, BookOpenCheck, BriefcaseBusiness, ClipboardCheck, Compass, FileText, Flag, FolderGit2, Gauge, GraduationCap, LineChart, Map, MessagesSquare, Radar, Rocket, ShieldCheck, Sparkles, Target, Trophy, UserRoundCheck, Wand2 } from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { CareerPaths } from '../components/landing/CareerPaths';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const BENEFITS = [
  [Compass, 'Clarity on where to start', 'Not sure which tech career fits you? Get paths matched to your skills and interests, with the reasoning explained.'],
  [Map, 'A plan, not a pile of links', 'Your roadmap is split into weekly milestones and tasks that fit the hours you actually have.'],
  [Radar, 'Know your gaps', 'See which skills you have, which you are still building and which the role asks for, kept separate and honest.'],
  [ShieldCheck, 'Honest guidance', 'Timelines are estimates, AI output is labelled, and nothing here promises a job.'],
];

const FEATURES = [
  [Wand2, 'AI Career Advisor', 'Ranked career recommendations with fit reasoning, strengths, gaps and side-by-side comparison.'],
  [Map, 'Adaptive Learning Roadmap', 'A week-by-week plan that adds practice when you struggle and lets you pause, resume or regenerate.'],
  [Radar, 'Skill Gap Analyzer', 'Compares your skills with a target role, separating self-reported skills from those you have practised.'],
  [FolderGit2, 'Project Recommendations', 'Portfolio project ideas matched to your level, with milestones and what each project demonstrates.'],
  [BookOpenCheck, 'Learning Resources', 'A curated catalog of official documentation and courses you can filter, bookmark and attach to tasks.'],
  [MessagesSquare, 'Interview Preparation', 'Practice questions by role and topic, answer feedback and a view of your weakest topics.'],
  [FileText, 'Resume and Portfolio Analyzer', 'Upload or paste your resume and get specific, actionable feedback. Compare it with a job description.'],
  [BriefcaseBusiness, 'Internship Readiness', 'A transparent readiness score with a checklist, built from your skills, projects, resume and practice.'],
  [LineChart, 'Progress Tracking', 'Streaks, study hours, completion trends and achievements based on what you really did.'],
  [Bot, 'CareerPilot Assistant', 'A chat assistant that knows your profile, roadmap and progress, and can answer follow-up questions.'],
];

const STEPS = [
  [UserRoundCheck, 'Tell us about you', 'Share your education, skills, interests and how much time you have. Most questions are optional.'],
  [Sparkles, 'Get career guidance', 'Review recommended paths and the reasoning behind each. Pick one, or compare a few.'],
  [Map, 'Follow your roadmap', 'Work through weekly tasks with matched resources and projects, and log your progress.'],
  [Rocket, 'Prepare and apply', 'Practise interviews, improve your resume and track readiness for internships.'],
];

const JOURNEY = [
  [GraduationCap, 'Learn', 'Build fundamentals with a structured plan.'],
  [FolderGit2, 'Build', 'Turn skills into portfolio projects.'],
  [ClipboardCheck, 'Practise', 'Rehearse interviews and review your resume.'],
  [Flag, 'Apply', 'Check readiness, then apply with confidence.'],
];

export default function Landing() {
  useDocumentTitle('AI career guidance and learning roadmaps');
  const { user } = useAuth();
  const cta = user ? '/app' : '/signup';

  return (
    <div className="min-h-screen bg-bg">
      <PublicNavbar />
      <main>
        {/* Hero */}
        <section id="home" className="relative scroll-mt-20 overflow-hidden">
          <div className="pointer-events-none absolute -top-32 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" />
          <div className="pointer-events-none absolute right-0 top-40 h-72 w-72 rounded-full bg-accent/15 blur-[100px]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
            <div className="animate-fade-up">
              <span className="chip border-primary/40 bg-primary/10 text-primary"><Sparkles className="h-3.5 w-3.5" />AI-powered career guidance for students</span>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] text-ink sm:text-5xl lg:text-6xl">Your Future Career <span className="gradient-text">Starts Here.</span></h1>
              <p className="mt-5 max-w-xl text-lg text-muted">Discover the tech careers that fit you, then follow a personalised learning roadmap that adapts as you grow. Skills, projects, interview practice and readiness, all in one place.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button to={cta} size="lg">Build My Career Roadmap<ArrowRight className="h-4 w-4" /></Button>
                <Button variant="secondary" size="lg" to="/#career-paths" onClick={(e) => { e.preventDefault(); document.getElementById('career-paths')?.scrollIntoView({ behavior: 'smooth' }); }}>Explore Career Paths</Button>
              </div>
              <p className="mt-4 text-xs text-muted">Free to start. AI guidance is advisory and does not guarantee any job outcome.</p>
            </div>
            <HeroVisual />
          </div>
        </section>

        {/* Benefits */}
        <section className="border-y border-line bg-surface/40 py-16">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
            {BENEFITS.map(([Icon, title, text]) => (
              <div key={title}>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-3 font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">Everything you need to go from student to job-ready</h2>
              <p className="mt-3 text-muted">One connected workspace instead of ten scattered tools.</p>
            </div>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(([Icon, title, text]) => (
                <div key={title} className="card p-6 transition hover:-translate-y-1 hover:border-primary/50">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-gradient text-white"><Icon className="h-5 w-5" /></span>
                  <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-y border-line bg-surface/40 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">How it works</h2>
              <p className="mt-3 text-muted">Four steps, at your own pace.</p>
            </div>
            <ol className="mt-12 grid gap-6 md:grid-cols-4">
              {STEPS.map(([Icon, title, text], i) => (
                <li key={title} className="relative">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow"><Icon className="h-6 w-6" /></span>
                    <span className="text-3xl font-extrabold text-primary/30" aria-hidden="true">0{i + 1}</span>
                  </div>
                  <h3 className="mt-4 font-semibold text-ink">{title}</h3>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <CareerPaths />

        {/* Personalized learning */}
        <section className="border-y border-line bg-surface/40 py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">Learning that adapts to you</h2>
              <p className="mt-3 text-muted">Your roadmap is not a fixed syllabus. It responds to how you are really doing.</p>
              <ul className="mt-6 space-y-4">
                {[
                  [Target, 'Built around your goal and your hours', 'Pick a target role and a weekly time budget. Milestones are sized to match.'],
                  [Wand2, 'Extra practice when you struggle', 'Mark a task as difficult and the plan adds a practice task right after it, instead of moving on.'],
                  [Gauge, 'Re-plan without losing progress', 'Adapt the remaining plan, or start over, whenever your goals or schedule change.'],
                ].map(([Icon, t, d]) => (
                  <li key={t} className="flex gap-3"><span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent"><Icon className="h-4 w-4" /></span><div><p className="font-semibold text-ink">{t}</p><p className="text-sm text-muted">{d}</p></div></li>
                ))}
              </ul>
            </div>
            <RoadmapVisual />
          </div>
        </section>

        {/* Success journey */}
        <section className="py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold text-ink sm:text-4xl">Your journey, one milestone at a time</h2>
              <p className="mt-3 text-muted">Progress is measured by what you complete, and every win is recorded.</p>
            </div>
            <div className="relative mt-12 grid gap-6 md:grid-cols-4">
              <div className="pointer-events-none absolute left-[12%] right-[12%] top-7 hidden border-t-2 border-dashed border-primary/40 md:block" />
              {JOURNEY.map(([Icon, t, d]) => (
                <div key={t} className="relative text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-primary bg-bg text-primary"><Icon className="h-6 w-6" /></span>
                  <h3 className="mt-3 font-semibold text-ink">{t}</h3>
                  <p className="mx-auto mt-1 max-w-[16rem] text-sm text-muted">{d}</p>
                </div>
              ))}
            </div>
            <div className="mx-auto mt-10 flex max-w-xl items-center justify-center gap-2 text-sm text-muted"><Trophy className="h-4 w-4 text-warning" />Earn achievements as you hit real milestones, such as your first completed task or a 7-day streak.</div>
          </div>
        </section>

        {/* About */}
        <section id="about" className="scroll-mt-20 border-y border-line bg-surface/40 py-20">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold text-ink sm:text-4xl">About CareerPilot AI</h2>
            <p className="mt-4 text-muted">CareerPilot AI exists to help students and career starters turn “I want a job in tech” into a concrete, achievable plan. We combine AI-generated guidance with transparent, rule-based calculations, so you can see how recommendations and scores are produced.</p>
            <p className="mt-3 text-muted">We keep the guidance honest: AI output is labelled, timelines are estimates, skills you report are kept separate from skills you have practised, and we never promise a job.</p>
          </div>
        </section>

        {/* CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl bg-brand-gradient p-10 text-center text-white shadow-glow sm:p-14">
              <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
              <h2 className="relative text-3xl font-bold sm:text-4xl">Ready to chart your course?</h2>
              <p className="relative mx-auto mt-3 max-w-xl text-white/90">Create your free account, answer a few questions, and get your first roadmap in minutes.</p>
              <div className="relative mt-8 flex flex-wrap justify-center gap-3">
                <Link to={cta} className="btn bg-white !px-6 !py-3 text-base text-primary-strong hover:bg-white/90">Get Started<ArrowRight className="h-4 w-4" /></Link>
                {!user && <Link to="/login" className="btn border border-white/60 !px-6 !py-3 text-base text-white hover:bg-white/10">I already have an account</Link>}
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

/** Illustrative dashboard preview. All values are decorative placeholders and labelled as such. */
function HeroVisual() {
  return (
    <div className="relative animate-float" aria-hidden="true">
      <div className="card-glass p-5 shadow-glow">
        <div className="flex items-center justify-between">
          <div><p className="text-xs text-muted">Target role</p><p className="font-semibold text-ink">Frontend Developer</p></div>
          <span className="chip border-primary/40 text-primary"><Sparkles className="h-3 w-3" />AI roadmap</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[['Week', '3 of 24'], ['Tasks', '9 done'], ['Streak', '4 days']].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-line bg-surface-2/60 p-3"><p className="text-[11px] text-muted">{k}</p><p className="text-sm font-bold text-ink">{v}</p></div>
          ))}
        </div>
        <div className="mt-4 space-y-3">
          {[['HTML & CSS foundations', 100], ['JavaScript essentials', 60], ['React fundamentals', 15]].map(([t, p]) => (
            <div key={t}>
              <div className="mb-1 flex justify-between text-xs"><span className="text-ink">{t}</span><span className="text-muted">{p}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand-gradient" style={{ width: `${p}%` }} /></div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-[11px] text-muted">Illustrative preview</p>
      </div>
      <div className="card absolute -bottom-6 -left-4 hidden w-52 p-3 sm:block">
        <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-success/15 text-success"><Radar className="h-4 w-4" /></span><div><p className="text-xs font-semibold text-ink">Skill gap found</p><p className="text-[11px] text-muted">3 skills to practise</p></div></div>
      </div>
    </div>
  );
}

function RoadmapVisual() {
  const weeks = [['Foundations', 'done'], ['Core skills', 'done'], ['First project', 'now'], ['Advanced topics', 'next'], ['Portfolio & interview prep', 'next']];
  return (
    <div className="card p-6" aria-hidden="true">
      <div className="flex items-center gap-2 text-sm font-semibold text-ink"><Map className="h-4 w-4 text-primary" />Example roadmap</div>
      <ol className="mt-5 space-y-0">
        {weeks.map(([t, s], i) => (
          <li key={t} className="relative flex gap-4 pb-6 last:pb-0">
            {i < weeks.length - 1 && <span className="absolute left-[15px] top-8 h-full w-0.5 bg-line" />}
            <span className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${s === 'done' ? 'bg-success text-white' : s === 'now' ? 'bg-primary text-white ring-4 ring-primary/25' : 'border border-line bg-surface-2 text-muted'}`}>{s === 'done' ? '✓' : i + 1}</span>
            <div><p className="text-sm font-semibold text-ink">{t}</p><p className="text-xs text-muted">{s === 'done' ? 'Completed' : s === 'now' ? 'In progress' : 'Up next'}</p></div>
          </li>
        ))}
      </ol>
    </div>
  );
}
