import { Link, Navigate } from 'react-router-dom';
import { ClerkFailed, SignUp, useAuth } from '@clerk/react';
import { Info } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { codeflowClerkAppearance } from '../../styles/clerkAppearance';

export function SignupPage() {
  const { isLoaded, isSignedIn } = useAuth();

  if (isLoaded && isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register with Clerk to unlock CodeFlow AI visualization, execution tracing, and personalized diagnostics."
      footerLink={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#635BDB] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <ClerkFailed>
        <div className="mb-4 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          Clerk failed to load. Check your <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> configuration.
        </div>
      </ClerkFailed>

      <div className="mb-4 rounded-[12px] border border-[#635BDB]/20 bg-[#EEF0FF]/70 px-3.5 py-2.5 text-xs text-[#172033]">
        <div className="flex items-center gap-1.5 font-semibold text-[#635BDB]">
          <Info className="h-3.5 w-3.5 shrink-0" />
          Account Requirements
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
          This Clerk application requires a <strong className="text-[#172033]">username</strong>,{' '}
          <strong className="text-[#172033]">phone number</strong>,{' '}
          <strong className="text-[#172033]">email verification</strong>, and a password of at least{' '}
          <strong className="text-[#172033]">15 characters</strong> (or sign up with Google).
        </p>
      </div>

      {!isLoaded ? (
        <div className="flex h-72 items-center justify-center rounded-[14px] border border-[#E5E7EB] bg-white shadow-card">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#64748B]">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
            Loading registration…
          </div>
        </div>
      ) : (
        <SignUp
          routing="path"
          path="/signup"
          signInUrl="/login"
          fallbackRedirectUrl="/onboarding"
          appearance={codeflowClerkAppearance}
        />
      )}
    </AuthLayout>
  );
}
