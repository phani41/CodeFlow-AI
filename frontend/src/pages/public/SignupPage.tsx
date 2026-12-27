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
  User,
} from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { AuthInput } from '../../components/ui/AuthInput';
import { GoogleAuthButton } from '../../components/ui/GoogleAuthButton';
import {
  PhoneCountryInput,
  normalizeToE164,
  validatePhoneWithCountry,
} from '../../components/ui/PhoneCountryInput';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

const MIN_PASSWORD_LENGTH = 15;

export function SignupPage() {
  const navigate = useNavigate();
  const notify = useAppStore((s) => s.notify);
  const { isLoaded, isSignedIn } = useAuth();
  const { signUp, errors, fetchStatus } = useSignUp();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [ssoPending, setSsoPending] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string | undefined>>({});

  if (isLoaded && isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

function formatClerkPhoneError(message?: string): string | undefined {
  if (!message) return undefined;
  const lower = message.toLowerCase();
  if (lower.includes('country code') || lower.includes('not supported') || lower.includes('undeliverable')) {
    return `${message} Enable India (+91) SMS delivery under Clerk Dashboard → User & Authentication → SMS Allowlist (or connect Twilio).`;
  }
  return message;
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
      setLocalErrors({ global: error.longMessage || error.message });
    }
  };

  const sendNextRequiredVerification = async () => {
    if (!signUp) return;
    if (signUp.unverifiedFields.includes('email_address')) {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) {
        setLocalErrors({ global: error.longMessage || error.message });
      }
      return;
    }
    if (signUp.unverifiedFields.includes('phone_number')) {
      const { error } = await signUp.verifications.sendPhoneCode();
      if (error) {
        setLocalErrors({ global: formatClerkPhoneError(error.longMessage || error.message) });
      }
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
    const phoneErr = validatePhoneWithCountry(countryCode, phoneNumber);
    if (phoneErr) {
      nextErrors.phoneNumber = phoneErr;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setLocalErrors(nextErrors);
      return;
    }

    const formattedPhone = normalizeToE164(countryCode, phoneNumber);
    setLocalErrors({});
    const { error } = await signUp.password({
      emailAddress: emailAddress.trim(),
      password,
      username: username.trim(),
      phoneNumber: formattedPhone,
      firstName: firstName.trim(),
      lastName: lastName.trim() || undefined,
    });

    if (error) {
      setLocalErrors({ global: formatClerkPhoneError(error.longMessage || error.message) });
      return;
    }

    if (signUp.status === 'complete') {
      await finalizeSignUp();
      return;
    }

    if (signUp.status === 'missing_requirements') {
      await sendNextRequiredVerification();
    }
  };

  const handleUpdateMissingAttributes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;

    if (signUp.missingFields.includes('phone_number')) {
      const phoneErr = validatePhoneWithCountry(countryCode, phoneNumber);
      if (phoneErr) {
        setLocalErrors({ phoneNumber: phoneErr });
        return;
      }
    }

    setLocalErrors({});
    const formattedPhone = signUp.missingFields.includes('phone_number')
      ? normalizeToE164(countryCode, phoneNumber)
      : undefined;

    const { error } = await signUp.update({
      username: username.trim() || undefined,
      phoneNumber: formattedPhone || undefined,
      firstName: firstName.trim() || undefined,
      lastName: lastName.trim() || undefined,
    });

    if (error) {
      setLocalErrors({ global: formatClerkPhoneError(error.longMessage || error.message) });
      return;
    }

    if (signUp.status === 'complete') {
      await finalizeSignUp();
      return;
    }

    await sendNextRequiredVerification();
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    if (!verificationCode.trim()) {
      setLocalErrors({ code: 'Enter the 6-digit verification code.' });
      return;
    }
    setLocalErrors({});

    const verifyingEmail = signUp.unverifiedFields.includes('email_address');
    const res = verifyingEmail
      ? await signUp.verifications.verifyEmailCode({ code: verificationCode.trim() })
      : await signUp.verifications.verifyPhoneCode({ code: verificationCode.trim() });

    if (res.error) {
      setLocalErrors({ code: res.error.longMessage || res.error.message });
      return;
    }

    setVerificationCode('');
    if (signUp.status === 'complete') {
      await finalizeSignUp();
      return;
    }

    if (signUp.status === 'missing_requirements' && signUp.unverifiedFields.length > 0) {
      await sendNextRequiredVerification();
    }
  };

  const passwordProgress = Math.min(100, Math.round((password.length / MIN_PASSWORD_LENGTH) * 100));
  const passwordSatisfied = password.length >= MIN_PASSWORD_LENGTH;

  const isVerifyingEmail = Boolean(
    signUp?.status === 'missing_requirements' &&
      signUp.missingFields.length === 0 &&
      signUp.unverifiedFields.includes('email_address')
  );
  const isVerifyingPhone = Boolean(
    signUp?.status === 'missing_requirements' &&
      signUp.missingFields.length === 0 &&
      !signUp.unverifiedFields.includes('email_address') &&
      signUp.unverifiedFields.includes('phone_number')
  );
  const needsMissingProfileFields = Boolean(
    signUp?.status === 'missing_requirements' &&
      signUp.missingFields.length > 0 &&
      signUp.verifications?.externalAccount?.status === 'verified'
  );

  const globalError =
    localErrors.global ||
    errors?.global?.[0]?.longMessage ||
    errors?.global?.[0]?.message ||
    errors?.fields?.captcha?.message;

  return (
    <AuthLayout
      wide
      title={
        isVerifyingEmail
          ? 'Verify your email'
          : isVerifyingPhone
          ? 'Verify your phone number'
          : needsMissingProfileFields
          ? 'Complete your profile'
          : 'Create your account'
      }
      subtitle={
        isVerifyingEmail
          ? `We sent a verification code to ${signUp?.emailAddress || emailAddress}.`
          : isVerifyingPhone
          ? `We sent an SMS verification code to ${signUp?.phoneNumber || phoneNumber}.`
          : needsMissingProfileFields
          ? 'Provide the remaining required details for your Clerk account.'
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
      ) : isVerifyingEmail || isVerifyingPhone ? (
        <form onSubmit={handleVerifyCode} className="space-y-4" noValidate>
          <AuthInput
            id="signup-verify-code"
            label={isVerifyingEmail ? 'Email verification code' : 'SMS verification code'}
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
                Verify & Continue <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={isBusy}
              onClick={sendNextRequiredVerification}
              className="font-semibold text-[#635BDB] hover:underline"
            >
              Resend code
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
      ) : needsMissingProfileFields ? (
        <form onSubmit={handleUpdateMissingAttributes} className="space-y-4" noValidate>
          {signUp.missingFields.includes('username') && (
            <AuthInput
              id="signup-missing-username"
              label="Username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="arjun_verma"
              icon={<AtSign className="h-4 w-4" />}
              error={errors?.fields?.username?.message}
            />
          )}

          {signUp.missingFields.includes('phone_number') && (
            <PhoneCountryInput
              id="signup-missing-phone"
              countryCode={countryCode}
              mobileNumber={phoneNumber}
              onCountryCodeChange={(code) => {
                setCountryCode(code);
                setLocalErrors((prev) => ({ ...prev, phoneNumber: undefined, global: undefined }));
              }}
              onMobileNumberChange={(val) => {
                setPhoneNumber(val);
                setLocalErrors((prev) => ({ ...prev, phoneNumber: undefined, global: undefined }));
              }}
              error={localErrors.phoneNumber || formatClerkPhoneError(errors?.fields?.phoneNumber?.message)}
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
                placeholder="Arjun"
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
                placeholder="Verma"
                icon={<User className="h-4 w-4" />}
                error={errors?.fields?.lastName?.message}
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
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
                placeholder="arjun_verma"
                icon={<AtSign className="h-4 w-4" />}
                error={localErrors.username || errors?.fields?.username?.message}
              />

              <PhoneCountryInput
                id="signup-phone"
                countryCode={countryCode}
                mobileNumber={phoneNumber}
                onCountryCodeChange={(code) => {
                  setCountryCode(code);
                  setLocalErrors((prev) => ({ ...prev, phoneNumber: undefined, global: undefined }));
                }}
                onMobileNumberChange={(val) => {
                  setPhoneNumber(val);
                  setLocalErrors((prev) => ({ ...prev, phoneNumber: undefined, global: undefined }));
                }}
                error={localErrors.phoneNumber || formatClerkPhoneError(errors?.fields?.phoneNumber?.message)}
              />
            </div>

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
