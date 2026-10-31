import { Suspense, lazy } from 'react';
import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute, GuestRoute } from './components/layout/RouteGuards';
import DashboardLayout from './components/layout/DashboardLayout';
import { FullPageLoader, PageSkeleton } from './components/ui/Feedback';
import { ErrorBoundary } from './components/ErrorBoundary';
import Landing from './pages/Landing';

const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Forgot = lazy(() => import('./pages/PasswordReset').then((m) => ({ default: m.ForgotPassword })));
const Reset = lazy(() => import('./pages/PasswordReset').then((m) => ({ default: m.ResetPassword })));
const Privacy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Terms })));
const Contact = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Contact })));

const Overview = lazy(() => import('./pages/app/Overview'));
const Profile = lazy(() => import('./pages/app/Profile'));
const Advisor = lazy(() => import('./pages/app/Advisor'));
const Roadmaps = lazy(() => import('./pages/app/Roadmaps'));
const RoadmapDetail = lazy(() => import('./pages/app/RoadmapDetail'));
const SkillGap = lazy(() => import('./pages/app/SkillGap'));
const Projects = lazy(() => import('./pages/app/Projects'));
const Resources = lazy(() => import('./pages/app/Resources'));
const Interview = lazy(() => import('./pages/app/Interview'));
const Resume = lazy(() => import('./pages/app/Resume'));
const Readiness = lazy(() => import('./pages/app/Readiness'));
const Progress = lazy(() => import('./pages/app/Progress'));
const Saved = lazy(() => import('./pages/app/Saved'));
const Settings = lazy(() => import('./pages/app/Settings'));
const Notifications = lazy(() => import('./pages/app/Notifications'));

/** Scrolls to the #hash target (landing page sections) or back to the top on navigation. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      return () => clearTimeout(t);
    }
    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ScrollManager />
      <Suspense fallback={<FullPageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/contact" element={<Contact />} />
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<Forgot />} />
            <Route path="/reset-password" element={<Reset />} />
          </Route>
          <Route element={<ProtectedRoute requireOnboarded={false} />}>
            <Route path="/onboarding" element={<Onboarding />} />
          </Route>
          <Route path="/app" element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<Lazy><Overview /></Lazy>} />
              <Route path="profile" element={<Lazy><Profile /></Lazy>} />
              <Route path="advisor" element={<Lazy><Advisor /></Lazy>} />
              <Route path="roadmap" element={<Lazy><Roadmaps /></Lazy>} />
              <Route path="roadmap/:id" element={<Lazy><RoadmapDetail /></Lazy>} />
              <Route path="skills" element={<Lazy><SkillGap /></Lazy>} />
              <Route path="projects" element={<Lazy><Projects /></Lazy>} />
              <Route path="resources" element={<Lazy><Resources /></Lazy>} />
              <Route path="interview" element={<Lazy><Interview /></Lazy>} />
              <Route path="resume" element={<Lazy><Resume /></Lazy>} />
              <Route path="readiness" element={<Lazy><Readiness /></Lazy>} />
              <Route path="progress" element={<Lazy><Progress /></Lazy>} />
              <Route path="saved" element={<Lazy><Saved /></Lazy>} />
              <Route path="settings" element={<Lazy><Settings /></Lazy>} />
              <Route path="notifications" element={<Lazy><Notifications /></Lazy>} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

function Lazy({ children }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>;
}
