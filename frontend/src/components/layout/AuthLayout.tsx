import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { cn } from '../../utils/cn';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footerLink?: ReactNode;
  wide?: boolean;
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footerLink,
  wide = false,
}: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#F8FAFC] px-4 py-3.5 text-[#172033] sm:px-8 sm:py-4">
      {/* Subtle dot-grid & soft ambient radial accents */}
      <div className="auth-dot-grid pointer-events-none absolute inset-0 opacity-45" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-72 w-[540px] -translate-x-1/2 rounded-full bg-[#635BDB]/[0.08] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 h-56 w-[400px] -translate-x-1/2 rounded-full bg-[#8B7CF6]/[0.06] blur-3xl"
      />

      {/* Top Navigation Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link to="/" className="inline-flex items-center transition-opacity hover:opacity-85">
          <BrandLogo />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#64748B] shadow-sm transition-colors hover:border-[#CBD5E1] hover:text-[#172033]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
      </header>

      {/* Centered Authentication Card */}
      <main
        className={cn(
          'animate-auth-enter relative z-10 mx-auto my-2 w-full',
          wide ? 'max-w-[500px]' : 'max-w-[420px]'
        )}
      >
        <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.06)] sm:p-6">
          <div className="mb-4">
            <h1 className="text-xl font-bold tracking-[-0.02em] text-[#172033] sm:text-[22px]">
              {title}
            </h1>
            <p className="mt-1 text-xs text-[#64748B] sm:text-[13px]">{subtitle}</p>
          </div>

          {children}
        </div>

        {footerLink && (
          <div className="mt-3 text-center text-xs text-[#64748B]">{footerLink}</div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center text-[11px] text-[#64748B]">
        Protected by Clerk · CodeFlow AI
      </footer>
    </div>
  );
}
