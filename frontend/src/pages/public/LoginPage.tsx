import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ClerkFailed, useAuth, useSignIn } from '@clerk/react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { AuthInput } from '../../components/ui/AuthInput';
import { GoogleAuthButton } from '../../components/ui/GoogleAuthButton';
import { useAppStore } from '../../store/useAppStore';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const notify = useAppStore((s) => s.notify);
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn, errors, fetchStatus } = useSignIn();

  const redirectTarget = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaStrategy, setMfaStrategy] = useState<'email_code' | 'phone_code' | 'totp' | 'backup_code'>('email_code');
  const [localErrors, setLocalErrors] = useState<{
    identifier?: string;
    password?: string;
    code?: string;
    global?: string;
  }>({});
  const [ssoPending, setSsoPending] = useState(false);

  if (isLoaded && isSignedIn) {
    return <Navigate to={redirectTarget} replace />;
  }

  const isBusy = fetchStatus === 'fetching' || ssoPending;

  const finalizeSession = async () => {
    if (!signIn) return;
    await signIn.finalize({
      navigate: ({ session, decorateUrl }) => {
        const destination = session?.currentTask ? '/onboarding' : redirectTarget;
        const url = decorateUrl(destination);
        if (url.startsWith('http')) {
          window.location.href = url;
        } else {
          navigate(url, { replace: true });
        }
      },
    });
    notify('Welcome back to CodeFlow AI!');
  };

  const handleGoogleSignIn = async () => {
    if (!signIn) return;
    setLocalErrors({});
    setSsoPending(true);
    const { error } = await signIn.sso({
      strategy: 'oauth_google',
      redirectUrl: redirectTarget,
      redirectCallbackUrl: '/sso-callback',
    });
    if (error) {
      setSsoPending(false);
      setLocalErrors({ global: error.longMessage || error.message });
    }
  };

  const formatMfaDeliveryError = (error: { code?: string; message?: string; longMessage?: string }) => {
    const rawMessage = error.longMessage || error.message || 'Unable to send verification code.';
    const lower = `${error.code ?? ''} ${rawMessage}`.toLowerCase();
    if (
      lower.includes('country') ||
      lower.includes('sms') ||
      lower.includes('phone') ||
      lower.includes('deliver') ||
      lower.includes('allowlist')
    ) {
      return `${rawMessage} Enable your country code (such as India +91) in Clerk Dashboard -> User & Authentication -> SMS Allowlist, or choose another verification method.`;
    }
    return rawMessage;
  };

  const sendSecondFactorCode = async (strategy: 'email_code' | 'phone_code') => {
    if (!signIn) return;
    setLocalErrors({});
    try {
      const result =
        strategy === 'phone_code'
          ? await signIn.mfa.sendPhoneCode()
          : await signIn.mfa.sendEmailCode();
      const sendError = result?.error as
        | { code?: string; message?: string; longMessage?: string }
        | null
        | undefined;
      if (sendError) {
        setLocalErrors({ global: formatMfaDeliveryError(sendError) });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to send verification code.';
      setLocalErrors({ global: message });
    }
  };

  const prepareSecondFactorIfNeeded = async () => {
    if (!signIn) return;
    const factors = signIn.supportedSecondFactors || [];
    if (factors.some((f) => f.strategy === 'email_code')) {
      setMfaStrategy('email_code');
      await sendSecondFactorCode('email_code');
    } else if (factors.some((f) => f.strategy === 'phone_code')) {
      setMfaStrategy('phone_code');
      await sendSecondFactorCode('phone_code');
    } else if (factors.some((f) => f.strategy === 'totp')) {
      setMfaStrategy('totp');
    } else if (factors.some((f) => f.strategy === 'backup_code')) {
      setMfaStrategy('backup_code');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;

    const nextErrors: typeof localErrors = {};
    if (!identifier.trim()) {
      nextErrors.identifier = 'Enter your email address or username.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setLocalErrors(nextErrors);
      return;
    }

    setLocalErrors({});
    const { error } = await signIn.password({
      identifier: identifier.trim(),
      password,
    });

    if (error) {
      setLocalErrors({ global: error.longMessage || error.message });
      return;
    }

    if (signIn.status === 'complete') {
      await finalizeSession();
      return;
    }

    if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
      await prepareSecondFactorIfNeeded();
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    if (!mfaCode.trim()) {
      setLocalErrors({ code: 'Enter the verification code to continue.' });
      return;
    }
    setLocalErrors({});

    const res =
      mfaStrategy === 'phone_code'
        ? await signIn.mfa.verifyPhoneCode({ code: mfaCode.trim() })
        : mfaStrategy === 'totp'
        ? await signIn.mfa.verifyTOTP({ code: mfaCode.trim() })
        : mfaStrategy === 'backup_code'
        ? await signIn.mfa.verifyBackupCode({ code: mfaCode.trim() })
        : await signIn.mfa.verifyEmailCode({ code: mfaCode.trim() });

    if (res.error) {
      setLocalErrors({ code: res.error.longMessage || res.error.message });
      return;
    }

    if (signIn.status === 'complete') {
      await finalizeSession();
    }
  };

  const identifierError = localErrors.identifier || errors?.fields?.identifier?.message;
  const passwordError = localErrors.password || errors?.fields?.password?.message;
  const codeError = localErrors.code || errors?.fields?.code?.message;
  const globalError =
    localErrors.global || errors?.global?.[0]?.longMessage || errors?.global?.[0]?.message;

  const needsVerification =
    signIn?.status === 'needs_second_factor' || signIn?.status === 'needs_client_trust';

  return (
    <AuthLayout
      title={needsVerification ? 'Verify your identity' : 'Welcome back'}
      subtitle={
        needsVerification
          ? 'Complete your verification check to finish signing in to CodeFlow AI.'
          : 'Sign in to continue visualizing execution and tracking your progress.'
      }
      footerLink={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="font-semibold text-[#635BDB] hover:text-[#5249C9] hover:underline">
            Sign up
          </Link>
        </>
      }
    >
      <ClerkFailed>
        <div className="mb-4 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Clerk failed to initialize. Verify <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> and network connectivity.
          </span>
        </div>
      </ClerkFailed>

      {!isLoaded || !signIn ? (
        <div className="space-y-4 py-2" aria-busy="true">
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-[#EEF0FF]" />
        </div>
      ) : needsVerification ? (
        <form onSubmit={handleMfaSubmit} className="space-y-4" noValidate>
          <div className="rounded-[12px] border border-[#635BDB]/20 bg-[#EEF0FF]/60 p-3.5 text-xs text-[#172033]">
            <div className="flex items-center gap-1.5 font-semibold text-[#635BDB]">
              <ShieldCheck className="h-4 w-4" />
              {signIn.status === 'needs_client_trust' ? 'New device verification' : 'Two-factor authentication'}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
              {mfaStrategy === 'totp'
                ? 'Enter the 6-digit code from your authenticator app.'
                : mfaStrategy === 'backup_code'
                ? 'Enter one of your backup recovery codes.'
                : `Enter the verification code sent via ${mfaStrategy === 'phone_code' ? 'SMS' : 'email'}.`}
            </p>
          </div>

          <AuthInput
            id="login-mfa-code"
            label="Verification code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={mfaCode}
            onChange={(e) => {
              setMfaCode(e.target.value);
              setLocalErrors({});
            }}
            placeholder="123456"
            icon={<KeyRound className="h-4 w-4" />}
            error={codeError}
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
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#5249C9] focus:outline-none focus:ring-4 focus:ring-[#635BDB]/25 disabled:cursor-not-allowed disabled:opacity-60"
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

          <div className="flex items-center justify-between pt-1 text-xs">
            {(mfaStrategy === 'email_code' || mfaStrategy === 'phone_code') && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void sendSecondFactorCode(mfaStrategy)}
                className="font-semibold text-[#635BDB] hover:underline"
              >
                Resend code
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                signIn.reset();
                setMfaCode('');
                setLocalErrors({});
              }}
              className="ml-auto font-medium text-[#64748B] hover:text-[#172033]"
            >
              Use another account
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <GoogleAuthButton
            label="Continue with Google"
            loading={ssoPending}
            disabled={isBusy}
            onClick={handleGoogleSignIn}
          />

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-[#E5E7EB]" />
            <span className="mx-3 shrink-0 text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
              or continue with email
            </span>
            <div className="flex-grow border-t border-[#E5E7EB]" />
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3.5" noValidate>
            <AuthInput
              id="login-identifier"
              label="Email address or username"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setLocalErrors((prev) => ({ ...prev, identifier: undefined, global: undefined }));
              }}
              placeholder="you@university.edu"
              icon={<Mail className="h-4 w-4" />}
              error={identifierError}
            />

            <AuthInput
              id="login-password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setLocalErrors((prev) => ({ ...prev, password: undefined, global: undefined }));
              }}
              placeholder="Enter your password"
              icon={<Lock className="h-4 w-4" />}
              error={passwordError}
              labelRight={
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#635BDB] transition-colors hover:text-[#5249C9] hover:underline"
                >
                  Forgot password?
                </Link>
              }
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

            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#64748B]">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E5E7EB] accent-[#635BDB]"
                />
                <span>Keep me signed in on this browser</span>
              </label>
            </div>

            {globalError && (
              <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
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
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  <span>Sign in</span>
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
