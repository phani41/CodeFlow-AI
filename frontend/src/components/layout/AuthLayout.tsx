import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, Sparkles } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-[440px_1fr]">
      <aside className="hidden flex-col justify-between bg-[#111827] p-10 text-white lg:flex">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 text-white">
            <BrandLogo className="text-white [&_span.bg-\[\#EEF0FF\]]:bg-[#635BDB]/25 [&_span.bg-\[\#EEF0FF\]]:text-[#C4B5FD]" />
          </Link>

          <div className="mt-16">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs font-medium text-[#C4B5FD]">
              <Sparkles className="h-3.5 w-3.5" /> Understand Code. Visualize Execution.
            </span>
            <h2 className="mt-6 text-3xl font-bold leading-tight tracking-tight">
              Turn every run into a clear mental model.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Predict outputs before running, inspect variable changes step by step, and practice with an adaptive AI tutor.
            </p>
          </div>
        </div>

        <div className="rounded-[12px] border border-slate-800 bg-slate-900/75 p-4 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Activity className="h-4 w-4 text-[#16A37A]" />
            CodeFlow AI Learning Loop
          </div>
          <p className="mt-1.5 leading-relaxed text-slate-400">
            Predict → Visualize → Compare What-If → Eliminate Misconceptions
          </p>
        </div>
      </aside>

      <main className="flex flex-col justify-between px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="lg:hidden">
            <BrandLogo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#172033]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="mx-auto my-8 w-full max-w-md rounded-[14px] border border-[#E5E7EB] bg-white p-7 shadow-card sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-[#172033]">{title}</h1>
          <p className="mt-1.5 text-sm text-[#64748B]">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        <p className="text-center text-xs text-[#64748B]">
          CodeFlow AI · Understand Code. Visualize Execution. Learn Smarter.
        </p>
      </main>
    </div>
  );
}
