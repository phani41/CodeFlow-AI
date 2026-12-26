import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { LandingPage } from '../pages/public/LandingPage';
import { LoginPage } from '../pages/public/LoginPage';
import { SignupPage } from '../pages/public/SignupPage';
import { ForgotPasswordPage } from '../pages/public/ForgotPasswordPage';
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
import { useAppStore } from '../store/useAppStore';

function AuthGate({ children }: { children: ReactNode }) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />

      {/* Authenticated application shell */}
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
