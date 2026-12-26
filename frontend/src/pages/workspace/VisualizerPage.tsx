import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Activity, Code2, Info, Terminal as TerminalIcon } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { ExecutionControls } from '../../components/editor/ExecutionControls';
import { VariableInspector } from '../../components/editor/VariableInspector';
import { ExecutionFlowGraph } from '../../components/editor/ExecutionFlowGraph';
import { TRACE_LIST } from '../../data/mockTraces';
import { workspaceService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

export function VisualizerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const settings = useAppStore((s) => s.settings);

  const trace = workspaceService.getTraceById(id);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(settings.defaultReplaySpeed);

  useEffect(() => {
    setStepIndex(0);
    setPlaying(false);
  }, [trace.id]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev + 1 >= trace.steps.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, speedMs, trace.steps.length]);

  const activeStep = trace.steps[stepIndex] || trace.steps[0];
  const lastIndex = Math.max(0, trace.steps.length - 1);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Step-by-Step Execution Replay"
        title="Execution Visualizer"
        description="Inspect current, previous, and next source lines alongside React Flow step graphs, variable mutations, and call stack frames."
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Choose execution trace dataset"
              value={trace.id}
              onChange={(e) => navigate(`/visualizer/${e.target.value}`)}
              className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033] outline-none focus:border-[#635BDB]"
            >
              {TRACE_LIST.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
            <Link
              to="/playground"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
            >
              <Code2 className="h-4 w-4 text-[#635BDB]" /> Playground
            </Link>
          </div>
        }
      />

      {/* Playback Controls */}
      <ExecutionControls
        currentStep={stepIndex}
        totalSteps={trace.steps.length}
        playing={playing}
        speedMs={speedMs}
        onFirst={() => {
          setPlaying(false);
          setStepIndex(0);
        }}
        onPrev={() => {
          setPlaying(false);
          setStepIndex((i) => Math.max(0, i - 1));
        }}
        onTogglePlay={() => {
          if (stepIndex >= lastIndex) setStepIndex(0);
          setPlaying((p) => !p);
        }}
        onNext={() => {
          setPlaying(false);
          setStepIndex((i) => Math.min(lastIndex, i + 1));
        }}
        onLast={() => {
          setPlaying(false);
          setStepIndex(lastIndex);
        }}
        onRestart={() => {
          setStepIndex(0);
          setPlaying(true);
        }}
        onSpeedChange={setSpeedMs}
        onSeek={(next) => {
          setPlaying(false);
          setStepIndex(next);
        }}
      />

      {/* Three-column layout: Code (left), Flow Visualization (center), Variables & Call Stack (right) */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* Left: Code panel */}
        <section className="space-y-3 xl:col-span-4">
          <CodeEditor
            value={trace.code}
            readOnly
            height="350px"
            filename={`${trace.title.toLowerCase().replace(/\s+/g, '-')}.js`}
            activeLine={activeStep.line}
            prevLine={activeStep.prevLine}
            nextLine={activeStep.nextLine}
            headerRight={
              <span className="font-mono text-[11px] text-[#C4B5FD]">
                Line {activeStep.line}
              </span>
            }
          />
          <div className="flex flex-wrap gap-3 rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#635BDB]" /> Current: L{activeStep.line}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" /> Previous:{' '}
              {activeStep.prevLine ? `L${activeStep.prevLine}` : '—'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#16A37A]" /> Next:{' '}
              {activeStep.nextLine ? `L${activeStep.nextLine}` : 'End'}
            </span>
          </div>
        </section>

        {/* Center: Execution Visualization + Step Details + Timeline */}
        <section className="space-y-4 xl:col-span-5">
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#635BDB]" />
                <h2 className="text-sm font-bold text-[#172033]">Execution Flow Graph</h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="primary" className="capitalize">
                  {activeStep.kind.replace('_', ' ')}
                </Badge>
                {activeStep.loopIteration !== undefined && (
                  <Badge variant="secondary">Loop iteration {activeStep.loopIteration}</Badge>
                )}
                {activeStep.conditionResult !== undefined && (
                  <Badge variant={activeStep.conditionResult ? 'success' : 'warning'}>
                    Condition: {String(activeStep.conditionResult)}
                  </Badge>
                )}
              </div>
            </div>

            <ExecutionFlowGraph
              steps={trace.steps}
              activeIndex={stepIndex}
              onSelectStep={(idx) => {
                setPlaying(false);
                setStepIndex(idx);
              }}
            />

            <div className="mt-3 rounded-[10px] border border-[#635BDB]/20 bg-[#EEF0FF]/60 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#635BDB]">
                <Info className="h-4 w-4" />
                Step {activeStep.step}: {activeStep.label}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#172033]">
                {activeStep.explanation}
              </p>
            </div>
          </div>

          {/* Execution Timeline */}
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                Execution Timeline
              </h3>
              <span className="text-xs text-[#64748B]">{trace.steps.length} events</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {trace.steps.map((st, idx) => (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex(idx);
                  }}
                  className={cn(
                    'min-w-[126px] shrink-0 rounded-[10px] border p-2.5 text-left transition-colors',
                    idx === stepIndex
                      ? 'border-[#635BDB] bg-[#EEF0FF]'
                      : 'border-[#E5E7EB] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#64748B]">
                    <span>#{st.step}</span>
                    <span>L{st.line}</span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-[#172033]">{st.label}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Variables & Call Stack */}
        <aside className="xl:col-span-3">
          <VariableInspector variables={activeStep.variables} callStack={activeStep.callStack} />
        </aside>
      </div>

      {/* Bottom: Console Output */}
      <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-4 text-slate-200">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300">
            <TerminalIcon className="h-4 w-4 text-[#8B7CF6]" />
            Program Output at Step {activeStep.step}
          </span>
          <span className="text-[11px] text-slate-400">Predefined trace dataset</span>
        </div>
        <pre className="font-mono text-xs text-emerald-300">
          {activeStep.stdoutSoFar || '(No console output emitted up to this step)'}
        </pre>
      </section>
    </div>
  );
}
