import { useNavigate } from 'react-router-dom';
import { HandleSSOCallback } from '@clerk/react';
import { BrandLogo } from '../../components/ui/BrandLogo';

export function SSOCallbackPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-[#172033]">
      <div className="w-full max-w-sm rounded-[16px] border border-[#E5E7EB] bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.06)]">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <div className="mx-auto mt-6 h-7 w-7 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
        <h1 className="mt-4 text-base font-bold text-[#172033]">Completing sign-in…</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Finalizing your Google session with Clerk and preparing your workspace.
        </p>

        <HandleSSOCallback
          navigateToApp={({ session, decorateUrl }) => {
            const destination = session?.currentTask
              ? '/onboarding'
              : '/dashboard';
            const url = decorateUrl(destination);
            if (url.startsWith('http')) {
              window.location.href = url;
            } else {
              navigate(url, { replace: true });
            }
          }}
          navigateToSignIn={() => navigate('/login', { replace: true })}
          navigateToSignUp={() => navigate('/signup', { replace: true })}
        />
      </div>
    </div>
  );
}
