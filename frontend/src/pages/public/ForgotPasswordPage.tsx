import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth, useSignIn } from '@clerk/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { AuthInput } from '../../components/ui/AuthInput';
import { useAppStore } from '../../store/useAppStore';

const MIN_PASSWORD_LENGTH = 15;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const notify = useAppStore((s) => s.notify);
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn, errors, fetchStatus } = useSignIn();

  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  if (isLoaded && isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  const isBusy = fetchStatus === 'fetching';

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    if (!email.trim() || !email.includes('@')) {
      setLocalError('Enter a valid email address.');
      return;
    }
    setLocalError('');

    const createRes = await signIn.create({ identifier: email.trim() });
    if (createRes.error) {
      setLocalError(createRes.error.longMessage || createRes.error.message);
      return;
    }

    const sendRes = await signIn.resetPasswordEmailCode.sendCode();
    if (sendRes.error) {
      setLocalError(sendRes.error.longMessage || sendRes.error.message);
      return;
    }
    setStep('code');
    notify('Verification code sent to your email.', 'info');
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    if (!code.trim()) {
      setLocalError('Enter the verification code sent to your email.');
      return;
    }
    setLocalError('');

    const res = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (res.error) {
      setLocalError(res.error.longMessage || res.error.message);
      return;
    }
    setStep('password');
  };

  const handleSubmitNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setLocalError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setLocalError('');

    const res = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
    if (res.error) {
      setLocalError(res.error.longMessage || res.error.message);
      return;
    }

    if (signIn.status === 'complete') {
      await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          const url = decorateUrl('/dashboard');
          if (url.startsWith('http')) {
            window.location.href = url;
          } else {
            navigate(url, { replace: true });
          }
        },
      });
      notify('Password updated and signed in!');
    }
  };

  const globalError =
    localError || errors?.global?.[0]?.longMessage || errors?.global?.[0]?.message;

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={
        step === 'email'
          ? 'Enter your account email to receive a password recovery code via Clerk.'
          : step === 'code'
          ? `Enter the 6-digit recovery code sent to ${email}.`
          : 'Choose a new password with at least 15 characters.'
      }
      footerLink={
        <>
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#635BDB] hover:text-[#5249C9] hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      {!isLoaded || !signIn ? (
        <div className="space-y-4 py-2" aria-busy="true">
          <div className="h-11 animate-pulse rounded-[10px] bg-slate-100" />
          <div className="h-11 animate-pulse rounded-[10px] bg-[#EEF0FF]" />
        </div>
      ) : step === 'email' ? (
        <form onSubmit={handleSendCode} className="space-y-4" noValidate>
          <AuthInput
            id="forgot-email"
            label="Account email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setLocalError('');
            }}
            placeholder="you@university.edu"
            icon={<Mail className="h-4 w-4" />}
            error={errors?.fields?.identifier?.message}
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
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#5249C9] disabled:opacity-60"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending code…
              </>
            ) : (
              <>
                Send recovery code <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      ) : step === 'code' ? (
        <form onSubmit={handleVerifyCode} className="space-y-4" noValidate>
          <AuthInput
            id="forgot-code"
            label="Verification code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setLocalError('');
            }}
            placeholder="123456"
            icon={<KeyRound className="h-4 w-4" />}
            error={errors?.fields?.code?.message}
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
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#5249C9] disabled:opacity-60"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
              </>
            ) : (
              <>
                Verify code <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => signIn.resetPasswordEmailCode.sendCode()}
            className="w-full text-center text-xs font-semibold text-[#635BDB] hover:underline"
          >
            Resend recovery code
          </button>
        </form>
      ) : (
        <form onSubmit={handleSubmitNewPassword} className="space-y-4" noValidate>
          <AuthInput
            id="forgot-new-password"
            label="New password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setLocalError('');
            }}
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            icon={<Lock className="h-4 w-4" />}
            error={errors?.fields?.password?.message}
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="grid h-7 w-7 place-items-center rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#172033]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
            <CheckCircle2
              className={`h-3.5 w-3.5 ${
                newPassword.length >= MIN_PASSWORD_LENGTH ? 'text-[#16A37A]' : 'text-[#94A3B8]'
              }`}
            />
            {newPassword.length}/{MIN_PASSWORD_LENGTH} characters minimum
          </p>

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
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Updating password…
              </>
            ) : (
              <>
                Update password & Sign in <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
