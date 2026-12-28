import { Suspense, lazy, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ClerkFailed, useAuth } from '@clerk/react';
import { AppShell } from '../components/layout/AppShell';
import { LandingPage } from '../pages/public/LandingPage';
import { LoginPage } from '../pages/public/LoginPage';
import { SignupPage } from '../pages/public/SignupPage';
import { ForgotPasswordPage } from '../pages/public/ForgotPasswordPage';
import { SSOCallbackPage } from '../pages/public/SSOCallbackPage';

// Lazy-load authenticated routes so Monaco Editor, Recharts, and XYFlow split out of the initial public bundle
const OnboardingPage = lazy(() =>
  import('../pages/public/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const DashboardPage = lazy(() =>
  import('../pages/workspace/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const PlaygroundPage = lazy(() =>
  import('../pages/workspace/PlaygroundPage').then((m) => ({ default: m.PlaygroundPage }))
);
const VisualizerPage = lazy(() =>
  import('../pages/workspace/VisualizerPage').then((m) => ({ default: m.VisualizerPage }))
);
const PredictPage = lazy(() =>
  import('../pages/workspace/PredictPage').then((m) => ({ default: m.PredictPage }))
);
const SimulatorPage = lazy(() =>
  import('../pages/workspace/SimulatorPage').then((m) => ({ default: m.SimulatorPage }))
);
const BugReplayPage = lazy(() =>
  import('../pages/workspace/BugReplayPage').then((m) => ({ default: m.BugReplayPage }))
);
const TutorPage = lazy(() =>
  import('../pages/learning/TutorPage').then((m) => ({ default: m.TutorPage }))
);
const MisconceptionsPage = lazy(() =>
  import('../pages/learning/MisconceptionsPage').then((m) => ({ default: m.MisconceptionsPage }))
);
const TestGeneratorPage = lazy(() =>
  import('../pages/learning/TestGeneratorPage').then((m) => ({ default: m.TestGeneratorPage }))
);
const LearningPathPage = lazy(() =>
  import('../pages/learning/LearningPathPage').then((m) => ({ default: m.LearningPathPage }))
);
const KnowledgeBasePage = lazy(() =>
  import('../pages/learning/KnowledgeBasePage').then((m) => ({ default: m.KnowledgeBasePage }))
);
const HistoryPage = lazy(() =>
  import('../pages/learning/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const AnalyticsPage = lazy(() =>
  import('../pages/learning/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const ProfilePage = lazy(() =>
  import('../pages/account/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('../pages/account/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-2.5 text-[#64748B]">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
      <span className="text-xs font-medium">Loading workspace…</span>
    </div>
  );
}

function AuthGate({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const location = useLocation();

  if (!isLoaded) {
    return (
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center gap-3 bg-transparent text-[#172033]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
        <p className="text-xs font-medium text-[#64748B]">Verifying your session…</p>
        <ClerkFailed>
          <p className="mt-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            Could not initialize Clerk authentication. Check your publishable key and network connection.
          </p>
        </ClerkFailed>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <Navigate
        to="/login"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  return <Suspense fallback={<RouteLoadingFallback />}>{children}</Suspense>;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public & Clerk auth routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login/*" element={<LoginPage />} />
      <Route path="/signup/*" element={<SignupPage />} />
      <Route path="/forgot-password/*" element={<ForgotPasswordPage />} />
      <Route path="/sso-callback" element={<SSOCallbackPage />} />

      {/* Authenticated onboarding & application shell */}
      <Route
        path="/onboarding"
        element={
          <AuthGate>
            <OnboardingPage />
          </AuthGate>
        }
      />

      <Route
        element={
          <AuthGate>
            <AppShell />
          </AuthGate>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/playground" element={<PlaygroundPage />} />
        <Route path="/visualizer" element={<Navigate to="/visualizer/latest" replace />} />
        <Route path="/visualizer/:id" element={<VisualizerPage />} />
        <Route path="/predict" element={<PredictPage />} />
        <Route path="/simulator" element={<SimulatorPage />} />
        <Route path="/ai-tutor" element={<TutorPage />} />
        <Route path="/misconceptions" element={<MisconceptionsPage />} />
        <Route path="/bug-replay" element={<BugReplayPage />} />
        <Route path="/test-generator" element={<TestGeneratorPage />} />
        <Route path="/learning-path" element={<LearningPathPage />} />
        <Route path="/resources" element={<KnowledgeBasePage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
