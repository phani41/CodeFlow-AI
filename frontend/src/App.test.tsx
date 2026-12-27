import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = {
  isLoaded: true,
  isSignedIn: false,
  signOut: vi.fn((cb?: () => void) => cb?.()),
  openUserProfile: vi.fn(),
  passwordSpy: vi.fn(async () => ({ error: null })),
  ssoSpy: vi.fn(async () => ({ error: null })),
  signUpPasswordSpy: vi.fn(async () => ({ error: null })),
};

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
        sendPhoneCode: vi.fn(async () => ({ error: null })),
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
      status: null,
      missingFields: [],
      unverifiedFields: [],
      emailAddress: '',
      phoneNumber: '',
      password: authState.signUpPasswordSpy,
      sso: authState.ssoSpy,
      update: vi.fn(async () => ({ error: null })),
      reset: vi.fn(),
      finalize: vi.fn(async () => ({ error: null })),
      verifications: {
        externalAccount: { status: null },
        sendEmailCode: vi.fn(async () => ({ error: null })),
        verifyEmailCode: vi.fn(async () => ({ error: null })),
        sendPhoneCode: vi.fn(async () => ({ error: null })),
        verifyPhoneCode: vi.fn(async () => ({ error: null })),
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

describe('CodeFlow AI with redesigned Clerk authentication', () => {
  beforeEach(() => {
    authState.isLoaded = true;
    authState.isSignedIn = false;
    authState.signOut.mockClear();
    authState.passwordSpy.mockClear();
    authState.ssoSpy.mockClear();
    authState.signUpPasswordSpy.mockClear();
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

  it('redirects /dashboard to /login and supports password toggle, validation, Google SSO, and Clerk sign-in', async () => {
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
  });

  it('renders /signup with 15-character password progress, required phone/username validation, and Clerk SignUp hook', () => {
    render(
      <MemoryRouter initialEntries={['/signup']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Create your account/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Minimum 15 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/chars min/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/First name/i), { target: { value: 'Arjun' } });
    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'arjunv' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'arjun@university.edu' },
    });
    expect(screen.getByLabelText(/Country code/i)).toHaveValue('+91');
    fireEvent.change(screen.getByLabelText(/Phone number/i), { target: { value: '9876543210' } });
    expect(screen.getByText('+919876543210')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Phone number/i), { target: { value: '+15551234567' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'very-long-student-pass-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    expect(authState.signUpPasswordSpy).toHaveBeenCalled();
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

  it('redirects authenticated users away from /login to /dashboard and supports sign-out', () => {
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
});
