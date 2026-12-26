import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@monaco-editor/react', () => ({
  default: ({ value, onChange }: { value: string; onChange?: (v: string) => void }) => (
    <textarea
      aria-label="Mock Code Editor"
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
    />
  ),
}));

import { App } from './App';
import { useAppStore } from './store/useAppStore';

describe('CodeFlow AI frontend platform', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the landing page with required hero copy and CTAs', () => {
    useAppStore.getState().logout();
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Understand Code\s*Beyond the Output\./i
    );
    expect(screen.getByRole('link', { name: /Start Learning/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Features/i })).toBeInTheDocument();
  });

  it('allows signing in via Demo Student and viewing the Dashboard', async () => {
    useAppStore.getState().logout();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    const demoButton = screen.getByRole('button', { name: /Continue as Demo Student/i });
    fireEvent.click(demoButton);

    expect(await screen.findByText(/Total Coding Sessions/i)).toBeInTheDocument();
    expect(screen.getByText(/Weekly Coding Activity/i)).toBeInTheDocument();
  });

  it('keeps actual output locked on Predict Output until prediction submission', () => {
    useAppStore.getState().login();
    render(
      <MemoryRouter initialEntries={['/predict']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByText(/Demo Output Locked/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/What exact console output do you predict/i);
    fireEvent.change(textarea, { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Prediction/i }));

    expect(screen.getByText(/Prediction matched actual demo output!/i)).toBeInTheDocument();
  });

  it('renders all 9 required topics on Learning Path', () => {
    useAppStore.getState().login();
    render(
      <MemoryRouter initialEntries={['/learning-path']}>
        <App />
      </MemoryRouter>
    );

    for (const topic of [
      'Variables and Data Types',
      'Operators',
      'Conditional Statements',
      'Loops',
      'Functions',
      'Arrays',
      'Objects',
      'Recursion',
      'Debugging',
    ]) {
      expect(screen.getByRole('heading', { level: 3, name: topic })).toBeInTheDocument();
    }
  });

  it('renders all workspace, AI learning, and account pages without crashing', () => {
    useAppStore.getState().login();
    const routes: Array<[string, RegExp]> = [
      ['/signup', /Create your account/i],
      ['/forgot-password', /Reset your password/i],
      ['/onboarding', /Tell us your name/i],
      ['/playground', /Code Playground/i],
      ['/visualizer/latest', /Execution Visualizer/i],
      ['/simulator', /What-If Simulator/i],
      ['/ai-tutor', /AI Tutor/i],
      ['/misconceptions', /Misconception Detector/i],
      ['/bug-replay', /Bug Replay/i],
      ['/test-generator', /Test Generator/i],
      ['/resources', /Knowledge Base/i],
      ['/history', /Session History/i],
      ['/analytics', /Progress Analytics/i],
      ['/profile', /Student Identity/i],
      ['/settings', /Workspace & Account Preferences/i],
    ];

    for (const [path, matcher] of routes) {
      render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      );
      expect(screen.getAllByText(matcher).length).toBeGreaterThan(0);
      cleanup();
    }
  });
});
