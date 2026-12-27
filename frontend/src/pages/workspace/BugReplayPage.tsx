import { useEffect, useMemo, useState } from 'react';
import { Bug, CheckCircle2, Loader2, Play, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { ExecutionControls } from '../../components/editor/ExecutionControls';
import { VariableInspector } from '../../components/editor/VariableInspector';
import { BUG_REPLAY_TEMPLATES } from '../../data/starterTemplates';
import { codingApi, tutorApi } from '../../services/apiService';
import { runJavaScriptInBrowser } from '../../services/browserExecution';
import { useAppStore } from '../../store/useAppStore';
import type { BugReplayTemplate, TraceStep } from '../../types/domain';
import { computeChangedLines } from '../../utils/format';
import { normalizeBackendTrace } from '../../utils/traceMapper';

interface ReplayRunState {
  buggySteps: TraceStep[];
  fixedSteps: TraceStep[];
  incorrectOutput: string;
  correctedOutput: string;
  incorrectError?: string;
  correctedError?: string;
  aiExplanation?: string;
  aiError?: string;
}

export function BugReplayPage() {
  const settings = useAppStore((s) => s.settings);
  const notify = useAppStore((s) => s.notify);
  const fetchProgress = useAppStore((s) => s.fetchProgress);

  const [scenario, setScenario] = useState<BugReplayTemplate>(BUG_REPLAY_TEMPLATES[0]);
  const [incorrectCode, setIncorrectCode] = useState(BUG_REPLAY_TEMPLATES[0].incorrectCode);
  const [correctedCode, setCorrectedCode] = useState(BUG_REPLAY_TEMPLATES[0].correctedCode);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [replayState, setReplayState] = useState<ReplayRunState | null>(null);

  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(settings.defaultReplaySpeed);

  const diff = useMemo(
    () => computeChangedLines(incorrectCode, correctedCode),
    [incorrectCode, correctedCode]
  );

  const maxSteps = replayState
    ? Math.max(replayState.buggySteps.length, replayState.fixedSteps.length, 1)
    : 0;

  const buggyStep = replayState
    ? replayState.buggySteps[Math.min(stepIndex, Math.max(replayState.buggySteps.length - 1, 0))]
    : undefined;
  const fixedStep = replayState
    ? replayState.fixedSteps[Math.min(stepIndex, Math.max(replayState.fixedSteps.length - 1, 0))]
    : undefined;

  useEffect(() => {
    if (!playing || !replayState) return;
    if (stepIndex >= maxSteps - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((s) => Math.min(s + 1, maxSteps - 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [playing, replayState, stepIndex, maxSteps, speedMs]);

  const selectScenario = (next: BugReplayTemplate) => {
    setScenario(next);
    setIncorrectCode(next.incorrectCode);
    setCorrectedCode(next.correctedCode);
    setReplayState(null);
    setRunError(null);
    setStepIndex(0);
    setPlaying(false);
  };

  const handleRunReplay = async () => {
    setRunning(true);
    setRunError(null);
    setPlaying(false);
    setStepIndex(0);
    try {
      const [buggyRes, fixedRes] = await Promise.all([
        runJavaScriptInBrowser({ code: incorrectCode }),
        runJavaScriptInBrowser({ code: correctedCode }),
      ]);

      await Promise.allSettled([
        codingApi.createSession({
          title: `${scenario.title} (Buggy)`,
          kind: 'Bug Replay',
          language: 'JavaScript',
          code: incorrectCode,
          input: [],
          output: buggyRes.output || null,
          errorMessage: buggyRes.error ?? null,
          executionStatus: buggyRes.ok ? 'Completed' : 'Runtime Error',
          durationMs: buggyRes.durationMs,
          steps: buggyRes.trace as unknown as Array<Record<string, unknown>>,
          truncated: buggyRes.truncated,
        }),
        codingApi.createSession({
          title: `${scenario.title} (Fixed)`,
          kind: 'Bug Replay',
          language: 'JavaScript',
          code: correctedCode,
          input: [],
          output: fixedRes.output || null,
          errorMessage: fixedRes.error ?? null,
          executionStatus: fixedRes.ok ? 'Completed' : 'Runtime Error',
          durationMs: fixedRes.durationMs,
          steps: fixedRes.trace as unknown as Array<Record<string, unknown>>,
          truncated: fixedRes.truncated,
        }),
      ]);

      const buggySteps = normalizeBackendTrace(
        buggyRes.trace,
        incorrectCode,
        buggyRes.output,
        buggyRes.error
      );
      const fixedSteps = normalizeBackendTrace(
        fixedRes.trace,
        correctedCode,
        fixedRes.output,
        fixedRes.error
      );

      let aiExplanation: string | undefined;
      let aiError: string | undefined;
      try {
        const aiRes = await tutorApi.invokeAi('bug-replay', {
          code: incorrectCode,
          error: buggyRes.error ?? `Buggy output: ${buggyRes.output} vs Corrected output: ${fixedRes.output}`,
          question: 'Explain why the buggy code diverges from the corrected version.',
          trace: buggyRes.trace.slice(0, 60),
        });
        aiExplanation = aiRes.explanation;
      } catch (err) {
        aiError = err instanceof Error ? err.message : 'AI explanation unavailable.';
      }

      setReplayState({
        buggySteps,
        fixedSteps,
        incorrectOutput: buggyRes.output,
        correctedOutput: fixedRes.output,
        incorrectError: buggyRes.error,
        correctedError: fixedRes.error,
        aiExplanation,
        aiError,
      });
      void fetchProgress();
      notify('Executed buggy and fixed traces for synchronized replay.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bug replay browser execution failed.';
      setRunError(msg);
      notify(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Error & Fix Execution Replay"
        title="Bug Replay"
        description="Execute incorrect and fixed programs inside the isolated browser sandbox, then step through synchronized traces side-by-side."
        action={
          <Button onClick={() => void handleRunReplay()} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {running ? 'Executing Traces…' : 'Run & Replay Traces'}
          </Button>
        }
      />

      {runError && <ApiErrorBanner title="Bug Replay execution failed" message={runError} />}

      <div className="flex flex-wrap gap-2">
        {BUG_REPLAY_TEMPLATES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectScenario(item)}
            className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
              item.id === scenario.id
                ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
            }`}
          >
            {item.title} · <span className="opacity-75">{item.bugType}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CodeEditor
          value={incorrectCode}
          onChange={setIncorrectCode}
          filename="buggy.js"
          themeMode={settings.editorTheme}
          fontSize={settings.editorFontSize}
          height="240px"
          activeLine={buggyStep?.line}
          diffRemovedLines={diff.removed}
          headerRight={
            <Badge variant="danger">
              <Bug className="h-3 w-3" /> Incorrect
            </Badge>
          }
        />

        <CodeEditor
          value={correctedCode}
          onChange={setCorrectedCode}
          filename="fixed.js"
          themeMode={settings.editorTheme}
          fontSize={settings.editorFontSize}
          height="240px"
          activeLine={fixedStep?.line}
          diffAddedLines={diff.added}
          headerRight={
            <Badge variant="success">
              <CheckCircle2 className="h-3 w-3" /> Corrected
            </Badge>
          }
        />
      </div>

      {replayState ? (
        <>
          <ExecutionControls
            currentStep={stepIndex}
            totalSteps={maxSteps}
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
              if (stepIndex >= maxSteps - 1) setStepIndex(0);
              setPlaying((p) => !p);
            }}
            onNext={() => {
              setPlaying(false);
              setStepIndex((s) => Math.min(maxSteps - 1, s + 1));
            }}
            onLast={() => {
              setPlaying(false);
              setStepIndex(maxSteps - 1);
            }}
            onRestart={() => {
              setPlaying(false);
              setStepIndex(0);
            }}
            onSpeedChange={setSpeedMs}
            onSeek={(idx) => {
              setPlaying(false);
              setStepIndex(idx);
            }}
          />

          <div className="grid gap-5 lg:grid-cols-2">
            {buggyStep && (
              <div className="space-y-3">
                <div className="rounded-[12px] border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
                  <strong>Buggy Trace (Step {stepIndex + 1}):</strong> {buggyStep.explanation}
                </div>
                <VariableInspector variables={buggyStep.variables} callStack={buggyStep.callStack} />
              </div>
            )}

            {fixedStep && (
              <div className="space-y-3">
                <div className="rounded-[12px] border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                  <strong>Fixed Trace (Step {stepIndex + 1}):</strong> {fixedStep.explanation}
                </div>
                <VariableInspector variables={fixedStep.variables} callStack={fixedStep.callStack} />
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-rose-600">
                Incorrect Output
              </p>
              <pre className="rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-rose-300">
                {replayState.incorrectError
                  ? `Error: ${replayState.incorrectError}`
                  : replayState.incorrectOutput || '(no output)'}
              </pre>
            </div>
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#16A37A]">
                Corrected Output
              </p>
              <pre className="rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-emerald-300">
                {replayState.correctedError
                  ? `Error: ${replayState.correctedError}`
                  : replayState.correctedOutput || '(no output)'}
              </pre>
            </div>
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#635BDB]">
                <Sparkles className="h-3.5 w-3.5" /> AI Fix Diagnosis
              </div>
              {replayState.aiError ? (
                <p className="text-xs text-red-600">{replayState.aiError}</p>
              ) : (
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#64748B]">
                  {replayState.aiExplanation || 'No AI diagnosis returned.'}
                </p>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-[12px] border border-dashed border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#64748B]">
          Click <strong>Run &amp; Replay Traces</strong> to capture synchronized browser sandbox traces for both the buggy and corrected code.
        </div>
      )}
    </div>
  );
}
