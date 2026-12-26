import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Show, UserButton } from '@clerk/react';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Bug,
  CheckCircle2,
  ChevronDown,
  Code2,
  GitCompareArrows,
  GraduationCap,
  Layers,
  Menu,
  MessageCircle,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  TestTube2,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';

const CORE_FEATURES = [
  {
    icon: Code2,
    title: 'Code Playground',
    description:
      'Write and test JavaScript snippets in a dark Monaco workspace with curated examples and console output.',
  },
  {
    icon: Activity,
    title: 'Execution Visualizer',
    description:
      'Step line-by-line through execution graphs, watch variable updates, and inspect active call stack frames.',
  },
  {
    icon: Target,
    title: 'Predict Output',
    description:
      'Commit to your expected output before seeing actual results to test and strengthen your mental model.',
  },
  {
    icon: GitCompareArrows,
    title: 'What-If Simulator',
    description:
      'Modify one operator, threshold, or step value and compare execution paths and variables side by side.',
  },
  {
    icon: MessageCircle,
    title: 'AI Tutor',
    description:
      'Ask questions grounded in your attached snippet and trace steps with clear, beginner-friendly explanations.',
  },
  {
    icon: BrainCircuit,
    title: 'Misconception Detector',
    description:
      'Spot recurring patterns—such as off-by-one boundaries or missing returns—backed by attempt evidence.',
  },
  {
    icon: Bug,
    title: 'Bug Replay',
    description:
      'Compare buggy and corrected code step by step with visual diff highlights and variable deltas.',
  },
  {
    icon: TestTube2,
    title: 'Test Generator',
    description:
      'Explore normal, boundary, edge, and invalid input cases to verify how your logic holds up under pressure.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Write or Pick a Focused Program',
    text: 'Start in the Code Playground with variables, loops, conditionals, functions, or arrays.',
  },
  {
    step: '02',
    title: 'Predict Output Before Revealing',
    text: 'State what you think the program will print before comparing against the simulated trace.',
  },
  {
    step: '03',
    title: 'Replay Every Line & Variable Change',
    text: 'Step forward or backward through the Execution Visualizer, React Flow graph, and What-If Simulator.',
  },
  {
    step: '04',
    title: 'Turn Mistakes into Mastery',
    text: 'Review detected misconception signals and follow your personalized Learning Path exercises.',
  },
];

const STUDENT_BENEFITS = [
  'Eliminate guesswork by seeing hidden loop iterations and call stack unwinding.',
  'Build durable intuition through predict-first practice rather than passive copy-paste.',
  'Pinpoint recurring misconceptions across variables, conditions, loops, and functions.',
  'Prepare confidently for university labs, coding assessments, and technical interviews.',
];

const FAQS = [
  {
    q: 'How is CodeFlow AI different from a standard online compiler?',
    a: 'Standard compilers only show final output or an error message. CodeFlow AI pairs a dark coding workspace with predict-first checks, step-by-step variable & stack visualization, what-if comparisons, and personalized misconception tracking.',
  },
  {
    q: 'How does authentication work in CodeFlow AI?',
    a: 'Student sign-up, login, verification, Google OAuth, and session protection are handled by Clerk, while the coding workspace, visualization traces, and analytics run seamlessly in frontend demo mode.',
  },
  {
    q: 'Can I explore the workspace after signing in?',
    a: 'Yes. Sign in or register via Clerk on /login or /signup and you will be routed straight into your protected CodeFlow AI dashboard and interactive workspace.',
  },
];

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172033]">
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-[#64748B] md:flex">
            <a href="#features" className="hover:text-[#172033]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172033]">
              How It Works
            </a>
            <a href="#architecture" className="hover:text-[#172033]">
              Architecture
            </a>
            <a href="#faq" className="hover:text-[#172033]">
              FAQ
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Show when="signed-in">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#635BDB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5249C9]"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
              <UserButton />
            </Show>
            <Show when="signed-out">
              <Link
                to="/login"
                className="rounded-[10px] px-3.5 py-2 text-sm font-semibold text-[#172033] hover:bg-[#F1F5F9]"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#635BDB] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#5249C9]"
              >
                Sign Up <ArrowRight className="h-4 w-4" />
              </Link>
            </Show>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle landing navigation"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] text-[#172033] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#E5E7EB] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-[#64748B]">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>
                How It Works
              </a>
              <a href="#architecture" onClick={() => setMobileMenuOpen(false)}>
                Architecture
              </a>
              <div className="mt-2 flex gap-2 border-t border-[#E5E7EB] pt-3">
                <Show when="signed-in">
                  <Link
                    to="/dashboard"
                    className="flex-1 rounded-[10px] bg-[#635BDB] py-2 text-center font-semibold text-white"
                  >
                    Open Dashboard
                  </Link>
                </Show>
                <Show when="signed-out">
                  <Link
                    to="/login"
                    className="flex-1 rounded-[10px] border border-[#E5E7EB] py-2 text-center font-semibold text-[#172033]"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    className="flex-1 rounded-[10px] bg-[#635BDB] py-2 text-center font-semibold text-white"
                  >
                    Sign Up
                  </Link>
                </Show>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero + Dashboard Preview */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#635BDB]/20 bg-[#EEF0FF] px-3 py-1 text-xs font-semibold text-[#635BDB]">
              <Sparkles className="h-3.5 w-3.5" />
              Understand Code. Visualize Execution. Learn Smarter.
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-[#172033] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Understand Code <span className="text-[#635BDB]">Beyond the Output.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#64748B]">
              CodeFlow AI combines interactive step-by-step execution visualization, predict-first exercises, what-if simulations, and personalized AI learning diagnostics so students build real mental models of how programs work.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Show when="signed-in">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-[12px] bg-[#635BDB] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5249C9]"
                >
                  Start Learning <ArrowRight className="h-4 w-4" />
                </Link>
              </Show>
              <Show when="signed-out">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 rounded-[12px] bg-[#635BDB] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5249C9]"
                >
                  Start Learning <ArrowRight className="h-4 w-4" />
                </Link>
              </Show>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-6 py-3 text-sm font-semibold text-[#172033] transition-colors hover:bg-[#F8FAFC]"
              >
                Explore Features
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16A37A]" /> Predict-first workflow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16A37A]" /> Live variable & stack traces
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#16A37A]" /> Adaptive misconception insights
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[14px] border border-[#E5E7EB] bg-white p-4 shadow-elevated">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#EEF0FF] text-[#635BDB]">
                    <Activity className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#172033]">Execution Workspace Preview</p>
                    <p className="text-[11px] text-[#64748B]">array-average.js · Step 4 of 12</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#16A37A]">
                  Prediction Matched
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-12">
                <div className="overflow-hidden rounded-[10px] border border-[#1F2937] bg-[#111827] p-3.5 font-mono text-[11px] leading-6 text-slate-300 sm:col-span-7">
                  <div>
                    <span className="mr-3 text-slate-500">01</span>
                    <span className="text-[#8B7CF6]">const</span> scores = [72, 91, 64];
                  </div>
                  <div>
                    <span className="mr-3 text-slate-500">02</span>
                    <span className="text-[#8B7CF6]">let</span> total = 0;
                  </div>
                  <div>
                    <span className="mr-3 text-slate-500">03</span>
                    <span className="text-[#8B7CF6]">for</span> (let i = 0; i &lt; 3; i++) {'{'}
                  </div>
                  <div className="-mx-3.5 border-l-2 border-[#8B7CF6] bg-[#635BDB]/25 px-3.5 text-white">
                    <span className="mr-3 text-slate-300">04</span>
                    {'  '}total += scores[i];
                  </div>
                  <div>
                    <span className="mr-3 text-slate-500">05</span>
                    {'}'}
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2.5 sm:col-span-5">
                  <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Variable State
                    </p>
                    <div className="mt-2 space-y-1.5 font-mono text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#635BDB]">i</span>
                        <span className="font-semibold text-[#172033]">0</span>
                      </div>
                      <div className="flex justify-between rounded bg-[#EEF0FF] px-1.5 py-0.5">
                        <span className="text-[#635BDB]">total</span>
                        <span className="font-semibold text-[#16A37A]">0 → 72</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#635BDB]">scores</span>
                        <span className="text-[#64748B]">[72, 91, 64]</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[10px] border border-[#635BDB]/20 bg-[#EEF0FF]/70 p-3 text-xs">
                    <p className="font-semibold text-[#635BDB]">AI Trace Insight</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#172033]">
                      Iteration 1 reads <code className="font-mono">scores[0]</code> (72) and updates <code className="font-mono">total</code> before incrementing <code className="font-mono">i</code>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="border-t border-[#E5E7EB] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#635BDB]">
              Eight Core Capabilities
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#172033]">
              Everything you need to reason about program execution
            </h2>
            <p className="mt-3 text-sm text-[#64748B]">
              Designed by combining interactive tracing clarity, modern coding workspace layout, and structured student learning loops.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_FEATURES.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-[12px] border border-[#E5E7EB] bg-[#F8FAFC] p-5 transition-all hover:-translate-y-0.5 hover:border-[#635BDB]/35 hover:bg-white hover:shadow-card"
              >
                <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-[#172033]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#635BDB]">
                How It Works
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#172033]">
                A deliberate four-step learning loop
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
                Instead of immediately running code and guessing why an answer appeared, CodeFlow AI guides students to predict, inspect, experiment, and practice.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 rounded-[10px] bg-[#172033] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Sign In to Workspace <Play className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card"
                >
                  <span className="font-mono text-xs font-bold text-[#635BDB]">{item.step}</span>
                  <h3 className="mt-2 text-sm font-bold text-[#172033]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="architecture" className="border-t border-[#E5E7EB] bg-white py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#635BDB]">
              Multi-Agent AI Architecture
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#172033]">
              Modular architecture built for clarity and safety
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              CodeFlow AI pairs Clerk-protected student accounts with modular editor visualization, trace replay, and typed frontend service interfaces ready for backend agent integration.
            </p>

            <div className="mt-6 space-y-3">
              {STUDENT_BENEFITS.map((benefit) => (
                <div key={benefit} className="flex items-start gap-2.5 text-sm text-[#172033]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A37A]" />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-6 shadow-card lg:col-span-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                    <Code2 className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">React Student Workspace</p>
                    <p className="text-xs text-[#64748B]">Monaco Editor · React Flow · Recharts</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#635BDB]">CLIENT UI</span>
              </div>

              <div className="mx-auto h-5 w-px bg-[#CBD5E1]" />

              <div className="flex items-center justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#ECFDF5] text-[#16A37A]">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#172033]">Clerk Authentication & Session Gate</p>
                    <p className="text-xs text-[#64748B]">Email/Password · OAuth · Verification</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#16A37A]">AUTH</span>
              </div>

              <div className="mx-auto h-5 w-px bg-[#CBD5E1]" />

              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { icon: Layers, title: 'Trace & Diff Engine', sub: 'Line & variable states' },
                  { icon: BrainCircuit, title: 'Misconception Agent', sub: 'Evidence & patterns' },
                  { icon: GraduationCap, title: 'Tutor & Recommender', sub: 'Guided next steps' },
                ].map(({ icon: Icon, title, sub }) => (
                  <div
                    key={title}
                    className="rounded-[12px] border border-[#E5E7EB] bg-white p-3.5 text-center"
                  >
                    <span className="mx-auto grid h-8 w-8 place-items-center rounded-lg bg-[#F3F1FF] text-[#8B7CF6]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <p className="mt-2 text-xs font-bold text-[#172033]">{title}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">{sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#635BDB]">
              FAQ
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#172033]">
              Frequently asked questions
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="group rounded-[12px] border border-[#E5E7EB] bg-white px-5 py-4 shadow-card"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#172033]">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B] transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-[#64748B]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E5E7EB] bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandLogo />
            <p className="mt-2 text-xs text-[#64748B]">
              Understand Code. Visualize Execution. Learn Smarter.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-medium text-[#64748B]">
            <a href="#features" className="hover:text-[#172033]">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#172033]">
              How It Works
            </a>
            <Link to="/login" className="hover:text-[#172033]">
              Login
            </Link>
            <Link to="/signup" className="hover:text-[#172033]">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
