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
          fullName: 'Arjun Verma',
          firstName: 'Arjun',
          lastName: 'Verma',
          username: 'arjunv',
          primaryEmailAddress: { emailAddress: 'arjun.verma@university.edu' },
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

describe('CodeFlow AI Clerk authentication without mandatory phone/SMS', () => {
  beforeEach(() => {
    resetMockAuthState();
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
      authState.signUp.emailAddress = 'arjun@university.edu';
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

    fireEvent.change(screen.getByLabelText(/First name/i), { target: { value: 'Arjun' } });
    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'arjunv' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'arjun@university.edu' },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'very-long-student-pass-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));

    await waitFor(() => {
      expect(authState.signUp.passwordSpy).toHaveBeenCalledWith({
        emailAddress: 'arjun@university.edu',
        password: 'very-long-student-pass-15',
        username: 'arjunv',
        firstName: 'Arjun',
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

    fireEvent.change(screen.getByLabelText(/First name/i), { target: { value: 'Arjun' } });
    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'arjunv' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: 'arjun@university.edu' },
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

  it('grants Google OAuth / authenticated users dashboard and profile access without a phone number', async () => {
    authState.isSignedIn = true;
    authState.primaryPhoneNumber = null;

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Total Coding Sessions/i, {}, { timeout: 8000 })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clerk UserButton' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^Profile$/i }));
    expect(
      await screen.findByRole('heading', { name: /^Profile$/i }, { timeout: 8000 })
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('arjun.verma@university.edu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));
    expect(authState.signOut).toHaveBeenCalledOnce();
  }, 15000);
});
