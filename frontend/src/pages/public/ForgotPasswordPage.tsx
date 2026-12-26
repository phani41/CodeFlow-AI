import { Link, Navigate } from 'react-router-dom';
import { SignIn, useAuth } from '@clerk/react';
import { KeyRound } from 'lucide-react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { codeflowClerkAppearance } from '../../styles/clerkAppearance';

export function ForgotPasswordPage() {
  const { isLoaded, isSignedIn } = useAuth();

  if (isLoaded && isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email in Clerk below and choose “Forgot password?” to verify your identity and set a new password."
      footerLink={
        <>
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#635BDB] hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      <div className="mb-4 rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs text-[#64748B]">
        <div className="flex items-center gap-1.5 font-semibold text-[#172033]">
          <KeyRound className="h-3.5 w-3.5 text-[#635BDB]" />
          Clerk Password Recovery
        </div>
        <p className="mt-1 text-[11px] leading-relaxed">
          Enter your email address, click <strong className="text-[#172033]">Continue</strong>, and select <strong className="text-[#635BDB]">Forgot password?</strong> to receive a verification code.
        </p>
      </div>

      {!isLoaded ? (
        <div className="flex h-64 items-center justify-center rounded-[14px] border border-[#E5E7EB] bg-white shadow-card">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#64748B]">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
            Loading recovery flow…
          </div>
        </div>
      ) : (
        <SignIn
          routing="path"
          path="/forgot-password"
          signUpUrl="/signup"
          fallbackRedirectUrl="/dashboard"
          appearance={codeflowClerkAppearance}
        />
      )}
    </AuthLayout>
  );
}
