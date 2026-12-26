import { Link, Navigate, useLocation } from 'react-router-dom';
import { ClerkFailed, SignIn, useAuth } from '@clerk/react';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { codeflowClerkAppearance } from '../../styles/clerkAppearance';

export function LoginPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const location = useLocation();
  const redirectTarget = (location.state as { from?: string } | null)?.from || '/dashboard';

  if (isLoaded && isSignedIn) {
    return <Navigate to={redirectTarget} replace />;
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your email, username, or Google account to continue learning."
      footerLink={
        <>
          New to CodeFlow AI?{' '}
          <Link to="/signup" className="font-semibold text-[#635BDB] hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <ClerkFailed>
        <div className="mb-4 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          Clerk failed to load. Check that <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> is valid and reachable.
        </div>
      </ClerkFailed>

      {!isLoaded ? (
        <div className="flex h-64 items-center justify-center rounded-[14px] border border-[#E5E7EB] bg-white shadow-card">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#64748B]">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
            Loading sign-in…
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <SignIn
            routing="path"
            path="/login"
            signUpUrl="/signup"
            fallbackRedirectUrl={redirectTarget}
            appearance={codeflowClerkAppearance}
          />
          <p className="text-center text-xs text-[#64748B]">
            Need password recovery?{' '}
            <Link to="/forgot-password" className="font-semibold text-[#635BDB] hover:underline">
              Forgot password
            </Link>
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
