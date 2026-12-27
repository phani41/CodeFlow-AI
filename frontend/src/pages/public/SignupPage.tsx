import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ClerkFailed, useAuth, useSignUp } from '@clerk/react';
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  User,
} from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { AuthInput } from '../../components/ui/AuthInput';
import { GoogleAuthButton } from '../../components/ui/GoogleAuthButton';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

const MIN_PASSWORD_LENGTH = 15;
const NON_COLLECTED_MISSING_FIELDS = new Set(['phone_number', 'protect_check']);

interface ClerkLikeError {
  code?: string;
  message?: string;
  longMessage?: string;
  status?: number;
  errors?: Array<{
    code?: string;
    message?: string;
    longMessage?: string;
  }>;
}

export function formatClerkSignupError(error?: ClerkLikeError | null): string | undefined {
  if (!error) return undefined;
  const nested = error.errors?.[0];
  const code = nested?.code || error.code || '';
  const rawMessage =
    nested?.longMessage ||
    nested?.message ||
    error.longMessage ||
    error.message;

  if (!rawMessage && !code) return undefined;

  const lower = `${code} ${rawMessage ?? ''}`.toLowerCase();
  if (
    code === 'unsupported_country_code' ||
    code === 'not_allowed_access' ||
    error.status === 403 ||
    lower.includes('country code') ||
    lower.includes('not supported') ||
    lower.includes('phone')
  ) {
    return `${rawMessage || 'This sign-up request was blocked (403).'} CodeFlow AI does not require a phone number during registration. Ensure Phone number is set to Optional/Off in Clerk Dashboard → User & Authentication → Email, Phone, Username.`;
  }

  return rawMessage;
}

export function SignupPage() {
  const navigate = useNavigate();
  const notify = useAppStore((s) => s.notify);
  const { isLoaded, isSignedIn } = useAuth();
  const { signUp, errors, fetchStatus } = useSignUp();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [ssoPending, setSsoPending] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string | undefined>>({});

  if (isLoaded && isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  const isBusy = fetchStatus === 'fetching' || ssoPending;

  const finalizeSignUp = async () => {
    if (!signUp) return;
    await signUp.finalize({
      navigate: ({ session, decorateUrl }) => {
        const destination = session?.currentTask ? '/onboarding' : '/onboarding';
        const url = decorateUrl(destination);
        if (url.startsWith('http')) {
          window.location.href = url;
        } else {
          navigate(url, { replace: true });
        }
      },
    });
    notify('Account verified! Welcome to CodeFlow AI.');
  };

  const handleGoogleSignUp = async () => {
    if (!signUp) return;
    setLocalErrors({});
    setSsoPending(true);
    const { error } = await signUp.sso({
      strategy: 'oauth_google',
      redirectUrl: '/onboarding',
      redirectCallbackUrl: '/sso-callback',
    });
    if (error) {
      setSsoPending(false);
      setLocalErrors({ global: formatClerkSignupError(error as ClerkLikeError) });
    }
  };

  const sendEmailVerification = async () => {
    if (!signUp) return;
    if (!signUp.unverifiedFields.includes('email_address')) return;
    const { error } = await signUp.verifications.sendEmailCode();
    if (error) {
      setLocalErrors({ global: formatClerkSignupError(error as ClerkLikeError) });
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;

    const nextErrors: Record<string, string> = {};
    if (!firstName.trim()) nextErrors.firstName = 'First name is required.';
    if (!username.trim() || username.trim().length < 4) {
      nextErrors.username = 'Username must be at least 4 characters.';
    }
    if (!emailAddress.trim() || !emailAddress.includes('@')) {
      nextErrors.emailAddress = 'Enter a valid email address.';
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setLocalErrors(nextErrors);
      return;
    }

    setLocalErrors({});
    const { error } = await signUp.password({
      emailAddress: emailAddress.trim(),
      password,
      username: username.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim() || undefined,
    });

    if (error) {
      setLocalErrors({ global: formatClerkSignupError(error as ClerkLikeError) });
      return;
    }

    if (signUp.status === 'complete') {
      await finalizeSignUp();
      return;
    }

    if (signUp.status === 'missing_requirements') {
      await sendEmailVerification();
    }
  };

  const missingFields = signUp?.missingFields ?? [];
  const profileMissingFields = missingFields.filter(
    (field) => !NON_COLLECTED_MISSING_FIELDS.has(field)
  );

  const handleUpdateMissingAttributes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;

    const nextErrors: Record<string, string> = {};
    if (profileMissingFields.includes('username')) {
      const cleaned = username.trim();
      if (!cleaned || cleaned.length < 4) {
        nextErrors.username = 'Username must be at least 4 characters.';
      }
    }
    if (profileMissingFields.includes('first_name') && !firstName.trim()) {
      nextErrors.firstName = 'First name is required.';
    }
    if (
      profileMissingFields.includes('email_address') &&
      (!emailAddress.trim() || !emailAddress.includes('@'))
    ) {
      nextErrors.emailAddress = 'Enter a valid email address.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setLocalErrors(nextErrors);
      return;
    }

    setLocalErrors({});
    const { error } = await signUp.update({
      username: profileMissingFields.includes('username') ? username.trim() : undefined,
      firstName: profileMissingFields.includes('first_name') ? firstName.trim() : undefined,
      lastName: profileMissingFields.includes('last_name')
        ? lastName.trim() || undefined
        : undefined,
      emailAddress: profileMissingFields.includes('email_address')
        ? emailAddress.trim()
        : undefined,
    });

    if (error) {
      setLocalErrors({ global: formatClerkSignupError(error as ClerkLikeError) });
      return;
    }

    if (signUp.status === 'complete') {
      await finalizeSignUp();
      return;
    }

    await sendEmailVerification();
  };

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    if (!verificationCode.trim()) {
      setLocalErrors({ code: 'Enter the 6-digit verification code.' });
      return;
    }
    setLocalErrors({});

    const res = await signUp.verifications.verifyEmailCode({
      code: verificationCode.trim(),
    });

    if (res.error) {
      setLocalErrors({ code: formatClerkSignupError(res.error as ClerkLikeError) });
      return;
    }

    setVerificationCode('');
    if (signUp.status === 'complete') {
      await finalizeSignUp();
    }
  };

  const handleRetryCompletion = async () => {
    if (!signUp) return;
    setLocalErrors({});
    const { error } = await signUp.update({});
    if (error) {
      setLocalErrors({ global: formatClerkSignupError(error as ClerkLikeError) });
      return;
    }
    if ((signUp.status as string) === 'complete') {
      await finalizeSignUp();
      return;
    }
    if (signUp.missingFields.includes('phone_number')) {
      await signUp.reset();
      notify('Session refreshed — continue with Google or Email sign-up below.', 'info');
    }
  };

  const passwordProgress = Math.min(100, Math.round((password.length / MIN_PASSWORD_LENGTH) * 100));
  const passwordSatisfied = password.length >= MIN_PASSWORD_LENGTH;

  const isVerifyingEmail = Boolean(
    signUp?.status === 'missing_requirements' && signUp.unverifiedFields.includes('email_address')
  );
  const onlyPhoneRequiredByClerk = Boolean(
    signUp?.status === 'missing_requirements' &&
      !isVerifyingEmail &&
      profileMissingFields.length === 0 &&
      missingFields.includes('phone_number')
  );
  const needsMissingProfileFields = Boolean(
    signUp?.status === 'missing_requirements' &&
      !isVerifyingEmail &&
      (profileMissingFields.length > 0 || onlyPhoneRequiredByClerk)
  );

  const rawFirstError = Array.isArray(errors?.raw)
    ? (errors.raw[0] as ClerkLikeError | undefined)
    : undefined;
  const globalError =
    localErrors.global ||
    formatClerkSignupError(errors?.global?.[0] as ClerkLikeError | undefined) ||
    formatClerkSignupError(errors?.fields?.phoneNumber as ClerkLikeError | undefined) ||
    errors?.fields?.captcha?.message ||
    formatClerkSignupError(rawFirstError);

  return (
    <AuthLayout
      wide
      title={
        isVerifyingEmail
          ? 'Verify your email'
          : onlyPhoneRequiredByClerk
          ? 'Finish Clerk phone configuration'
          : needsMissingProfileFields
          ? 'Complete your profile'
          : 'Create your account'
      }
      subtitle={
        isVerifyingEmail
          ? `We sent an email verification code to ${signUp?.emailAddress || emailAddress}.`
          : onlyPhoneRequiredByClerk
          ? 'Your email and account details are ready. Phone collection has been disabled in CodeFlow AI.'
          : needsMissingProfileFields
          ? 'Provide the remaining details for your Clerk account. No phone number is required.'
          : 'Start visualizing execution and mastering code behavior.'
      }
      footerLink={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#635BDB] hover:text-[#5249C9] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <ClerkFailed>
        <div className="mb-4 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Clerk failed to initialize. Verify your publishable key configuration.</span>
        </div>
      </ClerkFailed>

      {!isLoaded || !signUp ? (
        <div className="space-y-3.5 py-2" aria-busy="true">
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-[#EEF0FF]" />
        </div>
      ) : isVerifyingEmail ? (
        <form onSubmit={handleVerifyEmailCode} className="space-y-4" noValidate>
          <AuthInput
            id="signup-verify-code"
            label="Email verification code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={verificationCode}
            onChange={(e) => {
              setVerificationCode(e.target.value);
              setLocalErrors({});
            }}
            placeholder="Enter 6-digit code"
            icon={<KeyRound className="h-4 w-4" />}
            error={localErrors.code || errors?.fields?.code?.message}
          />

          {globalError && (
            <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{globalError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5249C9] disabled:opacity-60"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
              </>
            ) : (
              <>
                Verify Email & Continue <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={isBusy}
              onClick={sendEmailVerification}
              className="font-semibold text-[#635BDB] hover:underline"
            >
              Resend email code
            </button>
            <button
              type="button"
              onClick={() => {
                signUp.reset();
                setVerificationCode('');
                setLocalErrors({});
              }}
              className="font-medium text-[#64748B] hover:text-[#172033]"
            >
              Start over
            </button>
          </div>
        </form>
      ) : onlyPhoneRequiredByClerk ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="space-y-2 rounded-[12px] border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950"
          >
            <div className="flex items-center gap-2 font-semibold text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              Clerk Dashboard still requires a phone number
            </div>
            <p className="leading-relaxed text-amber-900/90">
              CodeFlow AI removed phone collection and SMS OTP verification from registration, but your Clerk instance still lists <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">phone_number</code> as required before activating a session.
            </p>
            <p className="leading-relaxed text-amber-900/90">
              In <strong>Clerk Dashboard → User &amp; Authentication → Email, Phone, Username</strong>, make <strong>Phone number</strong> optional or disabled and turn off <strong>Verify at sign-up</strong>, then retry below.
            </p>
          </div>

          {globalError && (
            <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{globalError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={handleRetryCompletion}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#5249C9] disabled:opacity-60"
          >
            {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Check & Complete Sign-up
          </button>

          <div className="flex justify-end text-xs">
            <button
              type="button"
              onClick={() => {
                signUp.reset();
                setLocalErrors({});
              }}
              className="font-medium text-[#64748B] hover:text-[#172033]"
            >
              Start over
            </button>
          </div>
        </div>
      ) : needsMissingProfileFields ? (
        <form onSubmit={handleUpdateMissingAttributes} className="space-y-4" noValidate>
          {profileMissingFields.includes('first_name') && (
            <AuthInput
              id="signup-missing-first-name"
              label="First name"
              type="text"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                setLocalErrors((prev) => ({ ...prev, firstName: undefined }));
              }}
              placeholder="First name"
              icon={<User className="h-4 w-4" />}
              error={localErrors.firstName || errors?.fields?.firstName?.message}
            />
          )}

          {profileMissingFields.includes('username') && (
            <AuthInput
              id="signup-missing-username"
              label="Username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setLocalErrors((prev) => ({ ...prev, username: undefined }));
              }}
              placeholder="your_username"
              icon={<AtSign className="h-4 w-4" />}
              error={localErrors.username || errors?.fields?.username?.message}
            />
          )}

          {profileMissingFields.includes('email_address') && (
            <AuthInput
              id="signup-missing-email"
              label="Email address"
              type="email"
              value={emailAddress}
              onChange={(e) => {
                setEmailAddress(e.target.value);
                setLocalErrors((prev) => ({ ...prev, emailAddress: undefined }));
              }}
              placeholder="you@university.edu"
              icon={<Mail className="h-4 w-4" />}
              error={localErrors.emailAddress || errors?.fields?.emailAddress?.message}
            />
          )}

          {globalError && (
            <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{globalError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#5249C9] disabled:opacity-60"
          >
            {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Continue <ArrowRight className="h-4 w-4" />
          </button>

          <div className="flex justify-end text-xs">
            <button
              type="button"
              onClick={() => {
                signUp.reset();
                setLocalErrors({});
              }}
              className="font-medium text-[#64748B] hover:text-[#172033]"
            >
              Start over
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <GoogleAuthButton
            label="Continue with Google"
            loading={ssoPending}
            disabled={isBusy}
            onClick={handleGoogleSignUp}
          />

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#E5E7EB]" />
            <span className="mx-3 shrink-0 text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              or register with email
            </span>
            <div className="flex-grow border-t border-[#E5E7EB]" />
          </div>

          <form onSubmit={handleRegisterSubmit} className="space-y-2.5" noValidate>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <AuthInput
                id="signup-first-name"
                label="First name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setLocalErrors((prev) => ({ ...prev, firstName: undefined }));
                }}
                placeholder="First name"
                icon={<User className="h-4 w-4" />}
                error={localErrors.firstName || errors?.fields?.firstName?.message}
              />
              <AuthInput
                id="signup-last-name"
                label="Last name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
                icon={<User className="h-4 w-4" />}
                error={errors?.fields?.lastName?.message}
              />
            </div>

            <AuthInput
              id="signup-username"
              label="Username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setLocalErrors((prev) => ({ ...prev, username: undefined }));
              }}
              placeholder="your_username"
              icon={<AtSign className="h-4 w-4" />}
              error={localErrors.username || errors?.fields?.username?.message}
            />

            <AuthInput
              id="signup-email"
              label="Email address"
              type="email"
              autoComplete="email"
              value={emailAddress}
              onChange={(e) => {
                setEmailAddress(e.target.value);
                setLocalErrors((prev) => ({ ...prev, emailAddress: undefined }));
              }}
              placeholder="you@university.edu"
              icon={<Mail className="h-4 w-4" />}
              error={localErrors.emailAddress || errors?.fields?.emailAddress?.message}
            />

            <div>
              <AuthInput
                id="signup-password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setLocalErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder={`Minimum ${MIN_PASSWORD_LENGTH} characters`}
                icon={<Lock className="h-4 w-4" />}
                error={localErrors.password || errors?.fields?.password?.message}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="grid h-7 w-7 place-items-center rounded-md text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#172033]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              {/* Live 15-character Clerk password requirement meter */}
              <div className="mt-1.5 flex items-center gap-2.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-200',
                      passwordSatisfied ? 'bg-[#16A37A]' : 'bg-[#635BDB]'
                    )}
                    style={{ width: `${passwordProgress}%` }}
                  />
                </div>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 text-[11px] font-medium',
                    passwordSatisfied ? 'text-[#16A37A]' : 'text-[#64748B]'
                  )}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  <span className="font-mono">
                    {password.length}/{MIN_PASSWORD_LENGTH}
                  </span>{' '}
                  chars min
                </span>
              </div>
            </div>

            <div id="clerk-captcha" />

            {globalError && (
              <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{globalError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(99,91,219,0.35),0_4px_12px_rgba(99,91,219,0.2)] transition-all duration-150 hover:bg-[#5249C9] focus:outline-none focus:ring-4 focus:ring-[#635BDB]/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Creating account…
                </>
              ) : (
                <>
                  <span>Create account</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </AuthLayout>
  );
}
