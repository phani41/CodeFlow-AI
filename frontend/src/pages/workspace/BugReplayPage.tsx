import { useEffect, useState } from 'react';
import { ArrowRight, Bug, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { ExecutionControls } from '../../components/editor/ExecutionControls';
import { workspaceService } from '../../services/mockServices';
import { computeChangedLines } from '../../utils/format';

export function BugReplayPage() {
  const scenarios = workspaceService.getBugReplayScenarios();
  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const scenario = scenarios.find((s) => s.id === scenarioId) || scenarios[0];

  const maxSteps = Math.max(scenario.buggySteps.length, scenario.fixedSteps.length);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(950);
  const [viewMode, setViewMode] = useState<'replay' | 'diff'>('replay');

  useEffect(() => {
    setStepIndex(0);
    setPlaying(false);
  }, [scenario.id]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev + 1 >= maxSteps) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, speedMs, maxSteps]);

  const buggyStep = scenario.buggySteps[Math.min(stepIndex, scenario.buggySteps.length - 1)];
  const fixedStep = scenario.fixedSteps[Math.min(stepIndex, scenario.fixedSteps.length - 1)];
  const diff = computeChangedLines(scenario.incorrectCode, scenario.correctedCode);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Follow the Fix Step by Step"
        title="Bug Replay"
        description="Compare buggy vs corrected code side by side, highlight error lines, and step through how variable states diverge."
        action={
          <div className="flex flex-wrap gap-2">
            {(['replay', 'diff'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`h-9 rounded-[10px] border px-3.5 text-xs font-semibold capitalize ${
                  viewMode === mode
                    ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                    : 'border-[#E5E7EB] bg-white text-[#64748B]'
                }`}
              >
                {mode === 'replay' ? 'Replay Execution' : 'Side-by-Side Diff'}
              </button>
            ))}
          </div>
        }
      />

      {/* Scenario Selector */}
      <div className="flex flex-wrap gap-2">
        {scenarios.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setScenarioId(item.id)}
            className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
              item.id === scenarioId
                ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
            }`}
          >
            {item.title} · <span className="opacity-75">{item.bugType}</span>
          </button>
        ))}
      </div>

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
          setStepIndex((i) => Math.max(0, i - 1));
        }}
        onTogglePlay={() => {
          if (stepIndex >= maxSteps - 1) setStepIndex(0);
          setPlaying((p) => !p);
        }}
        onNext={() => {
          setPlaying(false);
          setStepIndex((i) => Math.min(maxSteps - 1, i + 1));
        }}
        onLast={() => {
          setPlaying(false);
          setStepIndex(maxSteps - 1);
        }}
        onRestart={() => {
          setStepIndex(0);
          setPlaying(true);
        }}
        onSpeedChange={setSpeedMs}
        onSeek={(idx) => {
          setPlaying(false);
          setStepIndex(idx);
        }}
      />

      {/* Side-by-side Code Panels */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <CodeEditor
            value={scenario.incorrectCode}
            readOnly
            height="230px"
            filename="incorrect.js"
            activeLine={viewMode === 'replay' ? buggyStep.line : undefined}
            errorLine={scenario.errorHighlightLine}
            diffRemovedLines={viewMode === 'diff' ? diff.removed : []}
            headerRight={<Badge variant="danger">Bug at line {scenario.errorHighlightLine}</Badge>}
          />
          <div className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            <strong>Buggy Step {buggyStep.step}:</strong> {buggyStep.explanation}
          </div>
        </div>

        <div className="space-y-2">
          <CodeEditor
            value={scenario.correctedCode}
            readOnly
            height="230px"
            filename="corrected.js"
            activeLine={viewMode === 'replay' ? fixedStep.line : undefined}
            diffAddedLines={viewMode === 'diff' ? diff.added : []}
            headerRight={<Badge variant="success">Corrected</Badge>}
          />
          <div className="rounded-[10px] border border-[#16A37A]/25 bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#172033]">
            <strong className="text-[#16A37A]">Fixed Step {fixedStep.step}:</strong>{' '}
            {fixedStep.explanation}
          </div>
        </div>
      </div>

      {/* Variable Comparison & Output Comparison */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-6">
          <h2 className="text-sm font-bold text-[#172033]">Variable State Comparison</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Comparing step {stepIndex + 1} snapshots between buggy and fixed execution
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-bold uppercase text-rose-700">Incorrect State</p>
              <div className="mt-2 space-y-1.5 font-mono text-xs">
                {buggyStep.variables.map((v) => (
                  <div key={v.name} className="flex justify-between gap-2">
                    <span className="text-[#64748B]">{v.name}</span>
                    <span className="font-semibold text-[#172033]">{v.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[10px] border border-[#16A37A]/25 bg-[#ECFDF5]/40 p-3">
              <p className="text-[11px] font-bold uppercase text-[#16A37A]">Corrected State</p>
              <div className="mt-2 space-y-1.5 font-mono text-xs">
                {fixedStep.variables.map((v) => (
                  <div key={v.name} className="flex justify-between gap-2">
                    <span className="text-[#64748B]">{v.name}</span>
                    <span className="font-semibold text-[#172033]">{v.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-6">
          <h2 className="text-sm font-bold text-[#172033]">Output Comparison & Root Cause</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-red-200 bg-red-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-red-700">
                <XCircle className="h-3.5 w-3.5" /> Buggy Output
              </div>
              <pre className="mt-1.5 font-mono text-xs text-[#172033]">
                {scenario.incorrectOutput}
              </pre>
            </div>
            <div className="rounded-[10px] border border-[#16A37A]/25 bg-[#ECFDF5] p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#16A37A]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Corrected Output
              </div>
              <pre className="mt-1.5 font-mono text-xs text-[#172033]">
                {scenario.correctedOutput}
              </pre>
            </div>
          </div>

          <div className="mt-4 rounded-[10px] border border-[#635BDB]/20 bg-[#EEF0FF]/60 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#635BDB]">
              <Sparkles className="h-4 w-4" /> Why the fix works <Bug className="h-3.5 w-3.5" />{' '}
              <ArrowRight className="h-3 w-3" /> <CheckCircle2 className="h-3.5 w-3.5 text-[#16A37A]" />
            </div>
            <p className="mt-1.5 leading-relaxed text-[#172033]">{scenario.explanation}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
