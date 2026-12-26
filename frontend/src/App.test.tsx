import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = {
  isLoaded: true,
  isSignedIn: false,
  signOut: vi.fn((cb?: () => void) => cb?.()),
  openUserProfile: vi.fn(),
};

vi.mock('@clerk/react', () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  ClerkFailed: () => null,
  Show: ({
    when,
    children,
  }: {
    when: 'signed-in' | 'signed-out';
    children: React.ReactNode;
  }) => {
    const show = when === 'signed-in' ? authState.isSignedIn : !authState.isSignedIn;
    return show ? <>{children}</> : null;
  },
  SignIn: () => <div data-testid="clerk-sign-in">Clerk SignIn Component</div>,
  SignUp: () => <div data-testid="clerk-sign-up">Clerk SignUp Component</div>,
  UserButton: Object.assign(
    () => <button type="button" aria-label="Clerk UserButton">Clerk UserButton</button>,
    {
      MenuItems: ({ children }: { children: React.ReactNode }) => <>{children}</>,
      Link: ({ label }: { label: string }) => <span>{label}</span>,
    }
  ),
  useAuth: () => ({
    isLoaded: authState.isLoaded,
    isSignedIn: authState.isSignedIn,
    userId: authState.isSignedIn ? 'user_clerk_test' : null,
    getToken: async () => (authState.isSignedIn ? 'mock-jwt' : null),
  }),
  useUser: () => ({
    isLoaded: authState.isLoaded,
    isSignedIn: authState.isSignedIn,
    user: authState.isSignedIn
      ? {
          id: 'user_clerk_test',
          fullName: 'Arjun Verma',
          firstName: 'Arjun',
          lastName: 'Verma',
          username: 'arjunv',
          primaryEmailAddress: { emailAddress: 'arjun.verma@university.edu' },
          primaryPhoneNumber: { phoneNumber: '+15551234567' },
          imageUrl: '',
          createdAt: new Date('2026-10-14T09:30:00.000Z'),
        }
      : null,
  }),
  useClerk: () => ({
    signOut: authState.signOut,
    openUserProfile: authState.openUserProfile,
  }),
}));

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

describe('CodeFlow AI with Clerk authentication', () => {
  beforeEach(() => {
    authState.isLoaded = true;
    authState.isSignedIn = false;
    authState.signOut.mockClear();
    authState.openUserProfile.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the landing page with Login and Sign Up when signed out', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Understand Code\s*Beyond the Output\./i
    );
    expect(screen.getAllByRole('link', { name: /Login/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Sign Up/i }).length).toBeGreaterThan(0);
  });

  it('renders /forgot-password with Clerk recovery flow', () => {
    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Reset your password/i })).toBeInTheDocument();
    expect(screen.getByTestId('clerk-sign-in')).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /dashboard to /login and renders split-screen Clerk SignIn', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.getByText(/Understand Code Beyond the Output\./i)).toBeInTheDocument();
    expect(screen.getByTestId('clerk-sign-in')).toBeInTheDocument();
  });

  it('renders /signup with Clerk SignUp and active 15-char / phone / username notice', () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByTestId('clerk-sign-up')).toBeInTheDocument();
    expect(screen.getByText(/15 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/phone number/i)).toBeInTheDocument();
    expect(screen.getByText(/username/i)).toBeInTheDocument();
  });

  it('redirects authenticated users away from /login and /signup to /dashboard and supports sign-out', () => {
    authState.isSignedIn = true;
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByText(/Total Coding Sessions/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clerk UserButton' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));
    expect(authState.signOut).toHaveBeenCalledOnce();
  });

  it('renders all protected workspace, AI learning, and account pages when signed in', () => {
    authState.isSignedIn = true;
    const routes: Array<[string, RegExp]> = [
      ['/onboarding', /Tell us your name/i],
      ['/playground', /Code Playground/i],
      ['/visualizer/latest', /Execution Visualizer/i],
      ['/predict', /Predict Output/i],
      ['/simulator', /What-If Simulator/i],
      ['/ai-tutor', /AI Tutor/i],
      ['/misconceptions', /Misconception Detector/i],
      ['/bug-replay', /Bug Replay/i],
      ['/test-generator', /Test Generator/i],
      ['/learning-path', /Learning Path/i],
      ['/resources', /Knowledge Base/i],
      ['/history', /Session History/i],
      ['/analytics', /Progress Analytics/i],
      ['/profile', /Student Identity/i],
      ['/settings', /Account & Security \(Clerk\)/i],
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
