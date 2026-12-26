import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Button } from '../../components/ui/Button';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address to receive recovery instructions.');
      return;
    }
    setSent(true);
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your student email and we will simulate sending a password recovery link."
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-[12px] border border-[#16A37A]/25 bg-[#ECFDF5] p-4 text-xs leading-relaxed text-[#172033]">
            <div className="flex items-center gap-2 font-bold text-[#16A37A]">
              <CheckCircle2 className="h-4 w-4" /> Recovery instructions simulated
            </div>
            <p className="mt-1.5 text-[#64748B]">
              In production, a reset email would be delivered to <strong>{email}</strong>. You can return to login to access the demo workspace.
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[#635BDB] text-sm font-semibold text-white hover:bg-[#5249C9]"
          >
            Return to Login <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reset-email" className="block text-xs font-semibold text-[#172033]">
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="arjun.verma@university.edu"
              className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:ring-2 focus:ring-[#635BDB]/20"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" className="w-full">
            Send Reset Link <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-[#64748B]">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-[#635BDB] hover:underline">
          Back to Login
        </Link>
      </p>
    </AuthLayout>
  );
}
