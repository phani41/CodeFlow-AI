import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Button } from '../../components/ui/Button';
import { authService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';

export function SignupPage() {
  const navigate = useNavigate();
  const login = useAppStore((s) => s.login);
  const notify = useAppStore((s) => s.notify);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the terms of use to create your account.');
      return;
    }

    setBusy(true);
    const created = await authService.signupDemo(fullName, email);
    login(created);
    setBusy(false);
    notify('Account created! Personalize your learning path.');
    navigate('/onboarding', { replace: true });
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start visualizing code execution and mastering programming fundamentals."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="signup-name" className="block text-xs font-semibold text-[#172033]">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Arjun Verma"
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:ring-2 focus:ring-[#635BDB]/20"
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-xs font-semibold text-[#172033]">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:ring-2 focus:ring-[#635BDB]/20"
          />
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-xs font-semibold text-[#172033]">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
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

        <div>
          <label htmlFor="signup-confirm" className="block text-xs font-semibold text-[#172033]">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:ring-2 focus:ring-[#635BDB]/20"
          />
        </div>

        <label className="flex items-start gap-2 text-xs text-[#64748B]">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB] accent-[#635BDB]"
          />
          <span>I accept the CodeFlow AI student terms of use and educational demo policy.</span>
        </label>

        {error && (
          <div className="flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Creating account…' : 'Create Account'} <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-[#64748B]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#635BDB] hover:underline">
          Login
        </Link>
      </p>
    </AuthLayout>
  );
}
