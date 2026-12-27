import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ClerkFailed, useAuth } from '@clerk/react';
import { AppShell } from '../components/layout/AppShell';
import { LandingPage } from '../pages/public/LandingPage';
import { LoginPage } from '../pages/public/LoginPage';
import { SignupPage } from '../pages/public/SignupPage';
import { ForgotPasswordPage } from '../pages/public/ForgotPasswordPage';
import { SSOCallbackPage } from '../pages/public/SSOCallbackPage';
import { OnboardingPage } from '../pages/public/OnboardingPage';
import { DashboardPage } from '../pages/workspace/DashboardPage';
import { PlaygroundPage } from '../pages/workspace/PlaygroundPage';
import { VisualizerPage } from '../pages/workspace/VisualizerPage';
import { PredictPage } from '../pages/workspace/PredictPage';
import { SimulatorPage } from '../pages/workspace/SimulatorPage';
import { BugReplayPage } from '../pages/workspace/BugReplayPage';
import { TutorPage } from '../pages/learning/TutorPage';
import { MisconceptionsPage } from '../pages/learning/MisconceptionsPage';
import { TestGeneratorPage } from '../pages/learning/TestGeneratorPage';
import { LearningPathPage } from '../pages/learning/LearningPathPage';
import { KnowledgeBasePage } from '../pages/learning/KnowledgeBasePage';
import { HistoryPage } from '../pages/learning/HistoryPage';
import { AnalyticsPage } from '../pages/learning/AnalyticsPage';
import { ProfilePage } from '../pages/account/ProfilePage';
import { SettingsPage } from '../pages/account/SettingsPage';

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
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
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
