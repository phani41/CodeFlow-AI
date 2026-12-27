import { useMemo, useState } from 'react';
import { GitCompare, Loader2, Play, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { WHAT_IF_TEMPLATES } from '../../data/starterTemplates';
import { codingApi, tutorApi } from '../../services/apiService';
import { runJavaScriptInBrowser } from '../../services/browserExecution';
import { useAppStore } from '../../store/useAppStore';
import type { WhatIfTemplate } from '../../types/domain';
import { computeChangedLines } from '../../utils/format';
import { extractFinalVariableMap, normalizeBackendTrace } from '../../utils/traceMapper';

interface ComparisonResult {
  originalOutput: string;
  modifiedOutput: string;
  originalError?: string;
  modifiedError?: string;
  originalStepsCount: number;
  modifiedStepsCount: number;
  changedVariables: Array<{ name: string; before: string; after: string }>;
  executionDifferences: string[];
  aiExplanation?: string;
  aiError?: string;
}

export function SimulatorPage() {
  const settings = useAppStore((s) => s.settings);
  const notify = useAppStore((s) => s.notify);
  const fetchProgress = useAppStore((s) => s.fetchProgress);

  const [scenario, setScenario] = useState<WhatIfTemplate>(WHAT_IF_TEMPLATES[0]);
  const [originalCode, setOriginalCode] = useState(WHAT_IF_TEMPLATES[0].originalCode);
  const [modifiedCode, setModifiedCode] = useState(WHAT_IF_TEMPLATES[0].modifiedCode);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);

  const diff = useMemo(
    () => computeChangedLines(originalCode, modifiedCode),
    [originalCode, modifiedCode]
  );

  const selectScenario = (next: WhatIfTemplate) => {
    setScenario(next);
    setOriginalCode(next.originalCode);
    setModifiedCode(next.modifiedCode);
    setComparison(null);
    setRunError(null);
  };

  const handleRunComparison = async () => {
    setRunning(true);
    setRunError(null);
    try {
      const [origRes, modRes] = await Promise.all([
        runJavaScriptInBrowser({ code: originalCode }),
        runJavaScriptInBrowser({ code: modifiedCode }),
      ]);

      await Promise.allSettled([
        codingApi.createSession({
          title: `${scenario.title} (Original)`,
          kind: 'Simulator',
          language: 'JavaScript',
          code: originalCode,
          input: [],
          output: origRes.output || null,
          errorMessage: origRes.error ?? null,
          executionStatus: origRes.ok ? 'Completed' : 'Runtime Error',
          durationMs: origRes.durationMs,
          steps: origRes.trace as unknown as Array<Record<string, unknown>>,
          truncated: origRes.truncated,
        }),
        codingApi.createSession({
          title: `${scenario.title} (Modified)`,
          kind: 'Simulator',
          language: 'JavaScript',
          code: modifiedCode,
          input: [],
          output: modRes.output || null,
          errorMessage: modRes.error ?? null,
          executionStatus: modRes.ok ? 'Completed' : 'Runtime Error',
          durationMs: modRes.durationMs,
          steps: modRes.trace as unknown as Array<Record<string, unknown>>,
          truncated: modRes.truncated,
        }),
      ]);

      const origSteps = normalizeBackendTrace(origRes.trace, originalCode, origRes.output, origRes.error);
      const modSteps = normalizeBackendTrace(modRes.trace, modifiedCode, modRes.output, modRes.error);
      const beforeVars = extractFinalVariableMap(origSteps);
      const afterVars = extractFinalVariableMap(modSteps);

      const allNames = Array.from(new Set([...Object.keys(beforeVars), ...Object.keys(afterVars)]));
      const changedVariables = allNames
        .filter((name) => beforeVars[name] !== afterVars[name])
        .map((name) => ({
          name,
          before: beforeVars[name] ?? '(not bound)',
          after: afterVars[name] ?? '(not bound)',
        }));

      const executionDifferences: string[] = [
        `Original recorded ${origSteps.length} trace step(s); modified recorded ${modSteps.length} step(s).`,
        origRes.output.trim() === modRes.output.trim()
          ? 'Console stdout matched across both versions.'
          : 'Console stdout diverged between original and modified code.',
      ];
      if (diff.added.length > 0 || diff.removed.length > 0) {
        executionDifferences.push(
          `Edited line(s): ${diff.added.length ? diff.added.join(', ') : diff.removed.join(', ')}.`
        );
      }

      let aiExplanation: string | undefined;
      let aiError: string | undefined;
      try {
        const aiRes = await tutorApi.invokeAi('compare', {
          code: modifiedCode,
          topic: scenario.title,
          question: `Compare original output (${origRes.output}) vs modified output (${modRes.output}). Changed lines: ${diff.added.join(', ')}`,
          trace: modRes.trace.slice(0, 60),
        });
        aiExplanation = aiRes.explanation;
      } catch (err) {
        aiError = err instanceof Error ? err.message : 'AI explanation service unavailable.';
      }

      setComparison({
        originalOutput: origRes.output,
        modifiedOutput: modRes.output,
        originalError: origRes.error,
        modifiedError: modRes.error,
        originalStepsCount: origSteps.length,
        modifiedStepsCount: modSteps.length,
        changedVariables,
        executionDifferences,
        aiExplanation,
        aiError,
      });

      void fetchProgress();
      notify('Executed original and modified programs in browser sandbox.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Side-by-side browser execution failed.';
      setRunError(msg);
      notify(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="What-If Code Experimentation"
        title="What-If Simulator"
        description="Edit a single condition, loop boundary, or step increment, then execute both programs side-by-side to observe real output and variable deltas."
        action={
          <Button onClick={() => void handleRunComparison()} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {running ? 'Running Comparison…' : 'Run Comparison'}
          </Button>
        }
      />

      {runError && <ApiErrorBanner title="Comparison execution failed" message={runError} />}

      <div className="flex flex-wrap gap-2">
        {WHAT_IF_TEMPLATES.map((item) => (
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
            {item.title}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CodeEditor
          value={originalCode}
          onChange={setOriginalCode}
          filename="original.js"
          themeMode={settings.editorTheme}
          fontSize={settings.editorFontSize}
          height="290px"
          diffRemovedLines={diff.removed}
          headerRight={<Badge variant="default">Original</Badge>}
        />
        <CodeEditor
          value={modifiedCode}
          onChange={setModifiedCode}
          filename="modified.js"
          themeMode={settings.editorTheme}
          fontSize={settings.editorFontSize}
          height="290px"
          diffAddedLines={diff.added}
          headerRight={<Badge variant="primary">Modified</Badge>}
        />
      </div>

      {comparison ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
                  Original Output
                </p>
                <Badge variant="default">{comparison.originalStepsCount} steps</Badge>
              </div>
              <pre className="rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-slate-200">
                {comparison.originalError
                  ? `Error: ${comparison.originalError}`
                  : comparison.originalOutput || '(no output)'}
              </pre>
            </div>

            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-[#635BDB]">
                  Modified Output
                </p>
                <Badge variant="primary">{comparison.modifiedStepsCount} steps</Badge>
              </div>
              <pre className="rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-emerald-300">
                {comparison.modifiedError
                  ? `Error: ${comparison.modifiedError}`
                  : comparison.modifiedOutput || '(no output)'}
              </pre>
            </div>

            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="mb-2 flex items-center gap-2">
                <GitCompare className="h-4 w-4 text-[#635BDB]" />
                <p className="text-xs font-bold uppercase tracking-wide text-[#172033]">
                  Changed Final Variables
                </p>
              </div>
              {comparison.changedVariables.length === 0 ? (
                <p className="rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                  No final variable bindings differed between the two runs.
                </p>
              ) : (
                <div className="space-y-2">
                  {comparison.changedVariables.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <code className="font-mono font-semibold text-[#635BDB]">{item.name}</code>
                      <span className="font-mono text-[#172033]">
                        {item.before} &rarr; <strong className="text-[#16A37A]">{item.after}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
              <h2 className="mb-3 text-sm font-bold text-[#172033]">Measured Execution Differences</h2>
              <ul className="space-y-2 text-xs text-[#64748B]">
                {comparison.executionDifferences.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-2.5"
                  >
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#635BDB]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
              <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#172033]">
                <Sparkles className="h-4 w-4 text-[#635BDB]" />
                AI Comparison Summary
              </div>
              {comparison.aiError ? (
                <ApiErrorBanner title="AI Service Unavailable" message={comparison.aiError} />
              ) : (
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#64748B]">
                  {comparison.aiExplanation || 'No AI explanation returned for this comparison.'}
                </p>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-dashed border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#64748B]">
          Click <strong>Run Comparison</strong> to execute both scripts in the browser sandbox and inspect real runtime outputs and variable diffs.
        </div>
      )}
    </div>
  );
}
