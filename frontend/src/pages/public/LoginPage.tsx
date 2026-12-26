import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Button } from '../../components/ui/Button';
import { authService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAppStore((s) => s.login);
  const notify = useAppStore((s) => s.notify);

  const [email, setEmail] = useState('arjun.verma@university.edu');
  const [password, setPassword] = useState('codeflow2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    const demoUser = await authService.loginDemo(email.trim());
    login({ ...demoUser, onboardingComplete: true });
    setBusy(false);
    notify(rememberMe ? 'Welcome back! Session remembered.' : 'Signed in to CodeFlow AI.');
    navigate(redirectTo, { replace: true });
  };

  const handleDemoEntry = async () => {
    setBusy(true);
    const demoUser = await authService.loginDemo('arjun.verma@university.edu');
    login({ ...demoUser, onboardingComplete: true });
    setBusy(false);
    notify('Entered CodeFlow AI demo workspace.');
    navigate(redirectTo, { replace: true });
  };

  return (
    <AuthLayout
      title="Sign in to CodeFlow AI"
      subtitle="Continue visualizing code execution and tracking your learning progress."
    >
      <div className="mb-5 rounded-[10px] border border-[#635BDB]/20 bg-[#EEF0FF]/70 px-3.5 py-2.5 text-xs text-[#172033]">
        <div className="flex items-center gap-1.5 font-semibold text-[#635BDB]">
          <Sparkles className="h-3.5 w-3.5" /> Frontend Demo Authentication
        </div>
        <p className="mt-1 text-[11px] text-[#64748B]">
          No external backend is connected in this phase. Submit the pre-filled demo credentials or click instant entry below.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-xs font-semibold text-[#172033]">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:ring-2 focus:ring-[#635BDB]/20"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#172033]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#635BDB] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white pl-3 pr-10 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:ring-2 focus:ring-[#635BDB]/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172033]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#64748B]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-[#E5E7EB] accent-[#635BDB]"
          />
          Remember me on this device
        </label>

        {error && (
          <div className="flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Signing in…' : 'Login'} <ArrowRight className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={handleDemoEntry}
          className="w-full"
        >
          Continue as Demo Student
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-[#64748B]">
        New to CodeFlow AI?{' '}
        <Link to="/signup" className="font-semibold text-[#635BDB] hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
