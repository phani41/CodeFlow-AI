import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Activity, Code2, Cpu, Loader2, Sparkles, Terminal as TerminalIcon } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { ExecutionControls } from '../../components/editor/ExecutionControls';
import { VariableInspector } from '../../components/editor/VariableInspector';
import { ExecutionFlowGraph } from '../../components/editor/ExecutionFlowGraph';
import { codingApi, tutorApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import type { AiTaskResponse, BackendExecutionTrace } from '../../types/domain';
import { normalizeBackendTrace } from '../../utils/traceMapper';

export function VisualizerPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const settings = useAppStore((s) => s.settings);
  const traces = useAppStore((s) => s.traces);
  const loadingTraces = useAppStore((s) => Boolean(s.loading.traces));
  const tracesError = useAppStore((s) => s.errors.traces);
  const fetchTraces = useAppStore((s) => s.fetchTraces);

  const [selectedTrace, setSelectedTrace] = useState<BackendExecutionTrace | null>(null);
  const [traceLoadError, setTraceLoadError] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(settings.defaultReplaySpeed);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<AiTaskResponse | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setTraceLoadError(null);
      const list = await fetchTraces();
      if (!active) return;

      const targetId =
        id && id !== 'latest' ? id : list[0]?.id;

      if (!targetId) {
        setSelectedTrace(null);
        return;
      }

      setLoadingDetail(true);
      try {
        const detail = await codingApi.getTraceById(targetId);
        if (!active) return;
        setSelectedTrace(detail);
        setStepIndex(0);
        setPlaying(false);
        setAiExplanation(null);
        setAiError(null);
      } catch (err) {
        if (!active) return;
        setTraceLoadError(err instanceof Error ? err.message : 'Unable to load execution trace.');
        setSelectedTrace(null);
      } finally {
        if (active) setLoadingDetail(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [id, fetchTraces]);

  const normalizedSteps = useMemo(() => {
    if (!selectedTrace) return [];
    return normalizeBackendTrace(selectedTrace.steps, selectedTrace.code);
  }, [selectedTrace]);

  const activeStep = normalizedSteps[stepIndex];

  useEffect(() => {
    if (!playing || normalizedSteps.length === 0) return;
    if (stepIndex >= normalizedSteps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, normalizedSteps.length - 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [playing, stepIndex, normalizedSteps.length, speedMs]);

  const handleExplainTrace = async () => {
    if (!selectedTrace) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await tutorApi.invokeAi('trace-explanation', {
        code: selectedTrace.code,
        trace: selectedTrace.steps.slice(0, 120),
      });
      setAiExplanation(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI trace explanation failed.');
      setAiExplanation(null);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Step-by-Step Runtime State"
        title="Execution Visualizer"
        description="Replay real container-recorded execution events, variable state changes, conditions, loop iterations, and call stacks."
        action={
          traces.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select execution trace"
                value={selectedTrace?.id ?? ''}
                onChange={(e) => {
                  if (e.target.value) navigate(`/visualizer/${e.target.value}`);
                }}
                className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033]"
              >
                {traces.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.createdAt.slice(0, 10)})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                disabled={aiLoading || !selectedTrace}
                onClick={() => void handleExplainTrace()}
              >
                {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {aiLoading ? 'Explaining…' : 'Explain Trace'}
              </Button>
            </div>
          ) : (
            <Link to="/playground">
              <Button size="sm">
                <Code2 className="h-4 w-4" /> Open Playground
              </Button>
            </Link>
          )
        }
      />

      {(tracesError || traceLoadError) && (
        <ApiErrorBanner
          message={traceLoadError || tracesError || 'Failed to load execution traces.'}
          onRetry={() => void fetchTraces()}
        />
      )}

      {(loadingTraces || loadingDetail) && !selectedTrace ? (
        <LoadingSkeleton rows={5} />
      ) : !selectedTrace || normalizedSteps.length === 0 || !activeStep ? (
        <EmptyState
          icon={<Activity className="h-6 w-6" />}
          title="No execution traces yet"
          description="Execute a JavaScript program in the Code Playground or Predict Output page to capture a real step-by-step execution trace."
          action={
            <Link to="/playground">
              <Button>Run Code in Playground</Button>
            </Link>
          }
        />
      ) : (
        <>
          <ExecutionControls
            currentStep={stepIndex}
            totalSteps={normalizedSteps.length}
            playing={playing}
            speedMs={speedMs}
            onFirst={() => {
              setPlaying(false);
              setStepIndex(0);
            }}
            onPrev={() => {
              setPlaying(false);
              setStepIndex((s) => Math.max(0, s - 1));
            }}
            onTogglePlay={() => {
              if (stepIndex >= normalizedSteps.length - 1) setStepIndex(0);
              setPlaying((p) => !p);
            }}
            onNext={() => {
              setPlaying(false);
              setStepIndex((s) => Math.min(normalizedSteps.length - 1, s + 1));
            }}
            onLast={() => {
              setPlaying(false);
              setStepIndex(normalizedSteps.length - 1);
            }}
            onRestart={() => {
              setPlaying(false);
              setStepIndex(0);
            }}
            onSpeedChange={(ms) => setSpeedMs(ms)}
            onSeek={(idx) => {
              setPlaying(false);
              setStepIndex(idx);
            }}
          />

          {aiError && <ApiErrorBanner title="AI Trace Analysis Error" message={aiError} />}

          {aiExplanation?.explanation && (
            <div className="rounded-[12px] border border-[#635BDB]/25 bg-[#F8FAFC] p-4 shadow-card">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[#635BDB]">AI Trace Walkthrough</span>
                {aiExplanation.mode === 'local_retrieval' && (
                  <Badge variant="default">Retrieval Summary</Badge>
                )}
              </div>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#172033]">
                {aiExplanation.explanation}
              </p>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-12">
            <div className="space-y-3 xl:col-span-4">
              <CodeEditor
                value={selectedTrace.code}
                readOnly
                filename={selectedTrace.title}
                themeMode={settings.editorTheme}
                fontSize={settings.editorFontSize}
                height="430px"
                activeLine={activeStep.line}
                prevLine={activeStep.prevLine}
                nextLine={activeStep.nextLine}
                headerRight={<Badge variant="primary">Line {activeStep.line}</Badge>}
              />
              <div className="flex flex-wrap gap-3 rounded-[10px] border border-[#E5E7EB] bg-white px-3 py-2 text-[11px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#635BDB]" /> Current line
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" /> Previous line
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#8B7CF6]/50" /> Next line
                </span>
              </div>
            </div>

            <div className="space-y-4 xl:col-span-5">
              <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#EEF0FF] text-[#635BDB]">
                      <Cpu className="h-4 w-4" />
                    </span>
                    <h2 className="text-sm font-bold text-[#172033]">{activeStep.label}</h2>
                  </div>
                  <div className="flex gap-1.5">
                    {activeStep.loopIteration !== undefined && (
                      <Badge variant="secondary">Iteration #{activeStep.loopIteration}</Badge>
                    )}
                    {activeStep.conditionResult !== undefined && (
                      <Badge variant={activeStep.conditionResult ? 'success' : 'warning'}>
                        Condition: {String(activeStep.conditionResult)}
                      </Badge>
                    )}
                  </div>
                </div>

                <p className="mb-4 rounded-[10px] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#172033]">
                  {activeStep.explanation}
                </p>

                <ExecutionFlowGraph
                  steps={normalizedSteps}
                  activeIndex={stepIndex}
                  onSelectStep={(idx) => {
                    setPlaying(false);
                    setStepIndex(idx);
                  }}
                />
              </section>

              <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Execution Timeline
                </h3>
                <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
                  {normalizedSteps.map((step, idx) => (
                    <button
                      key={`${step.step}-${idx}`}
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setStepIndex(idx);
                      }}
                      className={`flex items-center justify-between rounded-[10px] border px-3 py-2 text-left text-xs transition-colors ${
                        idx === stepIndex
                          ? 'border-[#635BDB] bg-[#EEF0FF] font-semibold text-[#172033]'
                          : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B] hover:bg-white'
                      }`}
                    >
                      <span>
                        Step {idx + 1}: {step.label}
                      </span>
                      <span className="font-mono text-[11px]">L{step.line}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <div className="xl:col-span-3">
              <VariableInspector
                variables={activeStep.variables}
                callStack={activeStep.callStack}
              />
            </div>
          </div>

          <section className="rounded-[12px] border border-[#1F2937] bg-[#111827] p-4 text-slate-200">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-slate-300">
                <TerminalIcon className="h-4 w-4 text-[#8B7CF6]" />
                Execution Output Snapshot (Step {stepIndex + 1})
              </span>
              <span className="text-[11px] text-slate-400">
                Line {activeStep.line} · {selectedTrace.truncated ? 'Trace truncated at step cap' : 'Full trace recorded'}
              </span>
            </div>
            <pre className="min-h-[48px] whitespace-pre-wrap font-mono text-xs text-emerald-300">
              {activeStep.stdoutSoFar || '(No stdout captured yet at this step)'}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}
