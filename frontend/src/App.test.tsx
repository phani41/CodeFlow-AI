import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = {
  isLoaded: true,
  isSignedIn: false,
  primaryPhoneNumber: null as { phoneNumber: string } | null,
  signOut: vi.fn((cb?: () => void) => cb?.()),
  openUserProfile: vi.fn(),
  passwordSpy: vi.fn(async () => ({ error: null })),
  ssoSpy: vi.fn(async () => ({ error: null })),
  signInSendPhoneCodeSpy: vi.fn(async () => ({ error: null })),
  signUp: {
    status: null as string | null,
    missingFields: [] as string[],
    unverifiedFields: [] as string[],
    emailAddress: '',
    phoneNumber: '',
    externalAccountStatus: null as string | null,
    passwordSpy: vi.fn(),
    updateSpy: vi.fn(),
    finalizeSpy: vi.fn(async () => ({ error: null })),
    resetSpy: vi.fn(async () => ({ error: null })),
    ssoSpy: vi.fn(async () => ({ error: null })),
    sendEmailCodeSpy: vi.fn(async () => ({ error: null })),
    verifyEmailCodeSpy: vi.fn(async () => ({ error: null })),
    sendPhoneCodeSpy: vi.fn(async () => ({ error: null })),
    verifyPhoneCodeSpy: vi.fn(async () => ({ error: null })),
  },
};

function resetMockAuthState() {
  authState.isLoaded = true;
  authState.isSignedIn = false;
  authState.primaryPhoneNumber = null;
  authState.signOut.mockClear();
  authState.passwordSpy.mockClear();
  authState.ssoSpy.mockClear();
  authState.signInSendPhoneCodeSpy.mockClear();

  authState.signUp.status = null;
  authState.signUp.missingFields = [];
  authState.signUp.unverifiedFields = [];
  authState.signUp.emailAddress = '';
  authState.signUp.phoneNumber = '';
  authState.signUp.externalAccountStatus = null;

  authState.signUp.passwordSpy.mockReset();
  authState.signUp.passwordSpy.mockImplementation(async () => ({ error: null }));
  authState.signUp.updateSpy.mockReset();
  authState.signUp.updateSpy.mockImplementation(async () => ({ error: null }));
  authState.signUp.finalizeSpy.mockClear();
  authState.signUp.resetSpy.mockClear();
  authState.signUp.ssoSpy.mockClear();
  authState.signUp.sendEmailCodeSpy.mockClear();
  authState.signUp.verifyEmailCodeSpy.mockClear();
  authState.signUp.sendPhoneCodeSpy.mockClear();
  authState.signUp.verifyPhoneCodeSpy.mockClear();
}

vi.mock('@clerk/react', () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  ClerkFailed: () => null,
  HandleSSOCallback: () => <div>SSO Callback</div>,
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
          fullName: 'Test Student',
          firstName: 'Test',
          lastName: 'Student',
          username: 'test_student',
          primaryEmailAddress: { emailAddress: 'student@example.com' },
          primaryPhoneNumber: authState.primaryPhoneNumber,
          imageUrl: '',
          createdAt: new Date('2026-10-14T09:30:00.000Z'),
        }
      : null,
  }),
  useClerk: () => ({
    signOut: authState.signOut,
    openUserProfile: authState.openUserProfile,
  }),
  useSignIn: () => ({
    fetchStatus: 'idle',
    errors: { fields: { identifier: null, password: null, code: null }, global: null, raw: null },
    signIn: {
      status: 'needs_identifier',
      supportedSecondFactors: [],
      password: authState.passwordSpy,
      sso: authState.ssoSpy,
      create: vi.fn(async () => ({ error: null })),
      reset: vi.fn(),
      finalize: vi.fn(async () => ({ error: null })),
      mfa: {
        sendEmailCode: vi.fn(async () => ({ error: null })),
        verifyEmailCode: vi.fn(async () => ({ error: null })),
        sendPhoneCode: authState.signInSendPhoneCodeSpy,
        verifyPhoneCode: vi.fn(async () => ({ error: null })),
        verifyTOTP: vi.fn(async () => ({ error: null })),
        verifyBackupCode: vi.fn(async () => ({ error: null })),
      },
      resetPasswordEmailCode: {
        sendCode: vi.fn(async () => ({ error: null })),
        verifyCode: vi.fn(async () => ({ error: null })),
        submitPassword: vi.fn(async () => ({ error: null })),
      },
    },
  }),
  useSignUp: () => ({
    fetchStatus: 'idle',
    errors: {
      fields: {
        firstName: null,
        lastName: null,
        emailAddress: null,
        phoneNumber: null,
        password: null,
        username: null,
        code: null,
        captcha: null,
        legalAccepted: null,
      },
      global: null,
      raw: null,
    },
    signUp: {
      get status() {
        return authState.signUp.status;
      },
      get missingFields() {
        return authState.signUp.missingFields;
      },
      get unverifiedFields() {
        return authState.signUp.unverifiedFields;
      },
      get emailAddress() {
        return authState.signUp.emailAddress;
      },
      get phoneNumber() {
        return authState.signUp.phoneNumber;
      },
      password: authState.signUp.passwordSpy,
      sso: authState.signUp.ssoSpy,
      update: authState.signUp.updateSpy,
      reset: authState.signUp.resetSpy,
      finalize: authState.signUp.finalizeSpy,
      verifications: {
        externalAccount: {
          get status() {
            return authState.signUp.externalAccountStatus;
          },
        },
        sendEmailCode: authState.signUp.sendEmailCodeSpy,
        verifyEmailCode: authState.signUp.verifyEmailCodeSpy,
        sendPhoneCode: authState.signUp.sendPhoneCodeSpy,
        verifyPhoneCode: authState.signUp.verifyPhoneCodeSpy,
      },
    },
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
import { useAppStore } from './store/useAppStore';

function mockBackendApi(mode: 'empty' | 'error' = 'empty') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);

    if (mode === 'error' && url.includes('/api/progress')) {
      return new Response(
        JSON.stringify({ error: { code: 'service_unavailable', message: 'Database unavailable' } }),
        { status: 503, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('/api/profile')) {
      return new Response(
        JSON.stringify({
          id: 'prof_1',
          clerkUserId: 'user_clerk_test',
          name: 'Test Student',
          email: 'student@example.com',
          avatarInitials: 'TS',
          avatarUrl: null,
          bio: '',
          experience: 'Beginner',
          preferredLanguage: 'JavaScript',
          learningGoals: [],
          topicsOfInterest: [],
          onboardingComplete: true,
          joinedAt: '2026-10-14T09:30:00.000Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('/api/settings')) {
      return new Response(
        JSON.stringify({
          editorTheme: 'dark',
          editorFontSize: 14,
          defaultReplaySpeed: 800,
          showInlineHints: true,
          notifications: {
            streakReminders: true,
            weeklyDigest: true,
            misconceptionAlerts: true,
            newExercises: false,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('/api/progress')) {
      return new Response(
        JSON.stringify({
          totalSessions: 0,
          completedExercises: 0,
          totalPredictions: 0,
          correctPredictions: 0,
          predictionAccuracy: 0,
          activeMisconceptions: 0,
          totalAiInteractions: 0,
          streakDays: 0,
          weeklyActivity: [],
          monthlyActivity: [],
          accuracyTrend: [],
          topicMastery: [],
          mistakeTrend: [],
          strongConcepts: [],
          improvementConcepts: [],
          topics: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('/api/traces/')) {
      return new Response(
        JSON.stringify({
          id: 'trace-99',
          sessionId: 'sess-99',
          title: 'Sample Trace',
          language: 'JavaScript',
          code: 'const x = 1;\nconsole.log(x);',
          steps: [{ step: 1, kind: 'line', line: 1, variables: { x: 1 }, callStack: [] }],
          truncated: false,
          createdAt: '2026-12-27T12:00:00.000Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ items: [], nextCursor: null, hasMore: false }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  });
}

describe('CodeFlow AI Clerk authentication without mandatory phone/SMS', () => {
  beforeEach(() => {
    resetMockAuthState();
    useAppStore.getState().resetSessionData();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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

  it('redirects /dashboard to /login and supports password login and Google SSO without SMS', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Home/i })).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput.type).toBe('text');

    fireEvent.change(screen.getByLabelText(/Email address or username/i), {
      target: { value: 'student@university.edu' },
    });
    fireEvent.change(passwordInput, {
      target: { value: 'very-strong-password-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));
    expect(authState.passwordSpy).toHaveBeenCalledWith({
      identifier: 'student@university.edu',
      password: 'very-strong-password-15',
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }));
    expect(authState.ssoSpy).toHaveBeenCalled();
    expect(authState.signInSendPhoneCodeSpy).not.toHaveBeenCalled();
  });

  it('supports Email + Password signup without phone number or SMS OTP controls', async () => {
    authState.signUp.passwordSpy.mockImplementationOnce(async () => {
      authState.signUp.status = 'missing_requirements';
      authState.signUp.emailAddress = 'student@example.com';
      authState.signUp.unverifiedFields = ['email_address'];
      return { error: null };
    });
    authState.signUp.verifyEmailCodeSpy.mockImplementationOnce(async () => {
      authState.signUp.status = 'complete';
      authState.signUp.unverifiedFields = [];
      return { error: null };
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Create your account/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Phone number/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Country code/i)).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Minimum 15 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/chars min/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/First name/i), { target: { value: 'Test' } });
    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'test_student' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'student@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'very-long-student-pass-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    await waitFor(() => {
      expect(authState.signUp.passwordSpy).toHaveBeenCalledWith({
        emailAddress: 'student@example.com',
        password: 'very-long-student-pass-15',
        username: 'test_student',
        firstName: 'Test',
        lastName: undefined,
      });
    });
    expect(authState.signUp.sendEmailCodeSpy).toHaveBeenCalledOnce();
    expect(authState.signUp.sendPhoneCodeSpy).not.toHaveBeenCalled();

    rerender(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Verify your email/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Email verification code/i)).toBeInTheDocument();
    expect(screen.queryByText(/SMS verification code/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend email code/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Email verification code/i), {
      target: { value: '424242' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Verify Email & Continue/i }));

    await waitFor(() => {
      expect(authState.signUp.verifyEmailCodeSpy).toHaveBeenCalledWith({ code: '424242' });
      expect(authState.signUp.finalizeSpy).toHaveBeenCalledOnce();
    });
    expect(authState.signUp.sendPhoneCodeSpy).not.toHaveBeenCalled();
    expect(authState.signUp.verifyPhoneCodeSpy).not.toHaveBeenCalled();
  });

  it('completes Google OAuth profile without blocking on missing phone number and handles Clerk 403 errors', async () => {
    authState.signUp.status = 'missing_requirements';
    authState.signUp.externalAccountStatus = 'verified';
    authState.signUp.missingFields = ['username', 'phone_number'];
    authState.signUp.updateSpy.mockImplementationOnce(async () => {
      authState.signUp.status = 'complete';
      authState.signUp.missingFields = [];
      return { error: null };
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Complete your profile/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Username$/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Phone number/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Username$/i), { target: { value: 'phani_dev' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    await waitFor(() => {
      expect(authState.signUp.updateSpy).toHaveBeenCalledWith({
        username: 'phani_dev',
        firstName: undefined,
        lastName: undefined,
        emailAddress: undefined,
      });
      expect(authState.signUp.finalizeSpy).toHaveBeenCalledOnce();
    });
    expect(authState.signUp.sendPhoneCodeSpy).not.toHaveBeenCalled();

    // Verify Clerk 403 unsupported_country_code diagnostic handling and Clerk Dashboard notice
    authState.signUp.status = 'missing_requirements';
    authState.signUp.missingFields = ['phone_number'];
    rerender(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );
    expect(
      screen.getByText(/Clerk Dashboard still requires a phone number/i)
    ).toBeInTheDocument();
  });

  it('surfaces actionable Clerk 403 unsupported_country_code error if returned by Clerk API', async () => {
    authState.signUp.passwordSpy.mockResolvedValueOnce({
      error: {
        status: 403,
        code: 'api_response_error',
        errors: [
          {
            code: 'unsupported_country_code',
            message: 'Unsupported country code',
            longMessage:
              'Phone numbers from this country (India) are currently not supported. For more information, please contact support.',
          },
        ],
      },
    });

    render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/First name/i), { target: { value: 'Test' } });
    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'test_student' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'student@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'very-long-student-pass-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    expect(
      await screen.findByText(/Phone numbers from this country \(India\) are currently not supported/i)
    ).toBeInTheDocument();
  });

  it('renders /forgot-password with email recovery flow', () => {
    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Reset your password/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Account email/i)).toBeInTheDocument();
  });

  it('renders genuine zero counts and empty states when backend records are empty, plus profile and logout', async () => {
    authState.isSignedIn = true;
    authState.primaryPhoneNumber = null;
    mockBackendApi('empty');

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Total Coding Sessions/i, {}, { timeout: 15000 })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clerk UserButton' })).toBeInTheDocument();
    expect(await screen.findByText(/No activity yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No prediction history yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No coding sessions yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/28 sessions/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Arjun/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^Profile$/i }));
    expect(
      await screen.findByRole('heading', { name: /^Profile$/i }, { timeout: 8000 })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('student@example.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));
    expect(authState.signOut).toHaveBeenCalledOnce();
  }, 30000);

  it('surfaces backend API failures transparently instead of falling back to fake data', async () => {
    authState.isSignedIn = true;
    mockBackendApi('error');

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Unable to load backend data/i, {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByText(/Database unavailable/i)).toBeInTheDocument();
  }, 15000);

  it('supports direct navigation to /dashboard with query params and nested protected routes when signed in', async () => {
    authState.isSignedIn = true;
    mockBackendApi('empty');

    const { unmount } = render(
      <MemoryRouter initialEntries={['/dashboard?__clerk_handshake=token_abc']}>
        <App />
      </MemoryRouter>
    );
    expect(
      await screen.findByText(/Total Coding Sessions/i, {}, { timeout: 15000 })
    ).toBeInTheDocument();
    unmount();

    const { unmount: unmountNested } = render(
      <MemoryRouter initialEntries={['/visualizer/trace-99']}>
        <App />
      </MemoryRouter>
    );
    expect(
      await screen.findByRole('heading', { name: /Execution Visualizer/i }, { timeout: 8000 })
    ).toBeInTheDocument();
    unmountNested();

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <App />
      </MemoryRouter>
    );
    expect(
      await screen.findByRole('heading', { name: /^Settings$/i }, { timeout: 8000 })
    ).toBeInTheDocument();
  }, 30000);

  it('redirects unauthenticated nested route requests to /login and signs out back to /', async () => {
    authState.isSignedIn = false;

    const { unmount } = render(
      <MemoryRouter initialEntries={['/visualizer/trace-99?view=graph']}>
        <App />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    unmount();

    authState.isSignedIn = true;
    mockBackendApi('empty');

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <App />
      </MemoryRouter>
    );
    expect(
      await screen.findByText(/Total Coding Sessions/i, {}, { timeout: 15000 })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));
    expect(authState.signOut).toHaveBeenCalledOnce();
    expect(
      await screen.findByRole('heading', { level: 1, name: /Understand Code/i })
    ).toBeInTheDocument();
  }, 30000);
});
