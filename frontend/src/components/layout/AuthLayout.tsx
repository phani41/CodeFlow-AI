import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, BrainCircuit, Sparkles } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footerLink?: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: Activity,
    title: 'Visualize code execution',
    detail: 'Replay every line, variable update, loop iteration, and call stack frame.',
  },
  {
    icon: BrainCircuit,
    title: 'Detect programming misconceptions',
    detail: 'Spot recurring boundary, logic, and scope patterns backed by attempt evidence.',
  },
  {
    icon: Sparkles,
    title: 'Learn with personalized AI guidance',
    detail: 'Follow targeted exercises, predict-first checks, and tailored explanations.',
  },
];

export function AuthLayout({ title, subtitle, children, footerLink }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen bg-[#F8FAFC] text-[#172033] lg:grid-cols-12">
      {/* Left Showcase Panel */}
      <aside className="hidden flex-col justify-between border-r border-[#E5E7EB] bg-white px-10 py-9 lg:col-span-6 lg:flex xl:px-14">
        <div>
          <Link to="/" className="inline-flex items-center">
            <BrandLogo />
          </Link>

          <div className="mt-10 max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#635BDB]/20 bg-[#EEF0FF] px-3 py-1 text-xs font-semibold text-[#635BDB]">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Programming Education
            </span>

            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-[#172033] xl:text-4xl">
              Understand Code Beyond the Output.
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              CodeFlow AI helps students connect source code to runtime behavior through interactive execution visualization, predict-first practice, and personalized tutoring.
            </p>
          </div>

          <div className="mt-7 space-y-3.5 max-w-lg">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, detail }, index) => (
              <div
                key={itemTitle}
                className="flex items-start gap-3 rounded-[12px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-[#172033]">
                    {index + 1}. {itemTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{detail}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Code Visualization Illustration */}
          <div className="mt-7 max-w-lg rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 shadow-card">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-2.5 text-[11px]">
              <span className="font-semibold text-[#172033]">Execution Trace Preview</span>
              <span className="rounded-full bg-[#EEF0FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#635BDB]">
                Step 4 / 12 · i = 1
              </span>
            </div>

            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-12">
              <div className="rounded-[10px] border border-[#1F2937] bg-[#111827] p-3 font-mono text-[11px] leading-5 text-slate-300 sm:col-span-7">
                <div>
                  <span className="mr-2.5 text-slate-500">1</span>
                  <span className="text-[#8B7CF6]">let</span> sum = 0;
                </div>
                <div>
                  <span className="mr-2.5 text-slate-500">2</span>
                  <span className="text-[#8B7CF6]">for</span> (let i = 1; i &lt;= 3; i++) {'{'}
                </div>
                <div className="-mx-3 border-l-2 border-[#8B7CF6] bg-[#635BDB]/25 px-3 text-white">
                  <span className="mr-2.5 text-slate-300">3</span>
                  {'  '}sum += i;
                </div>
                <div>
                  <span className="mr-2.5 text-slate-500">4</span>
                  {'}'}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-[10px] border border-[#E5E7EB] bg-white p-2.5 font-mono text-[11px] sm:col-span-5">
                <div>
                  <p className="font-sans text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Variables
                  </p>
                  <div className="mt-1.5 flex justify-between">
                    <span className="text-[#635BDB]">i</span>
                    <span className="font-semibold text-[#172033]">1</span>
                  </div>
                  <div className="mt-1 flex justify-between rounded bg-[#EEF0FF] px-1.5 py-0.5">
                    <span className="text-[#635BDB]">sum</span>
                    <span className="font-semibold text-[#16A37A]">0 → 1</span>
                  </div>
                </div>
                <p className="mt-2 font-sans text-[10px] text-[#64748B]">
                  Condition <span className="font-mono text-[#172033]">1 &lt;= 3</span> → true
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-8 text-xs text-[#64748B]">
          CodeFlow AI · Understand Code. Visualize Execution. Learn Smarter.
        </p>
      </aside>

      {/* Right Authentication Panel */}
      <main className="flex flex-col justify-between bg-[#F8FAFC] px-4 py-7 sm:px-8 lg:col-span-6">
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

        <div className="mx-auto my-6 w-full max-w-[440px]">
          <div className="mb-5 text-center lg:text-left">
            <h2 className="text-2xl font-bold tracking-tight text-[#172033]">{title}</h2>
            <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p>
          </div>

          {children}

          {footerLink && (
            <div className="mt-5 text-center text-xs text-[#64748B]">{footerLink}</div>
          )}
        </div>

        <p className="text-center text-xs text-[#64748B] lg:hidden">
          Understand Code. Visualize Execution. Learn Smarter.
        </p>
        <div className="hidden lg:block" />
      </main>
    </div>
  );
}
