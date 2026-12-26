import { useState } from 'react';
import { ArrowRight, GitCompareArrows, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { workspaceService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';
import { computeChangedLines } from '../../utils/format';

export function SimulatorPage() {
  const scenarios = workspaceService.getWhatIfScenarios();
  const addSession = useAppStore((s) => s.addSession);
  const notify = useAppStore((s) => s.notify);

  const [scenarioId, setScenarioId] = useState(scenarios[0].id);
  const active = scenarios.find((s) => s.id === scenarioId) || scenarios[0];

  const [originalCode, setOriginalCode] = useState(active.originalCode);
  const [modifiedCode, setModifiedCode] = useState(active.modifiedCode);
  const [compared, setCompared] = useState(true);

  const loadScenario = (id: string) => {
    const found = scenarios.find((s) => s.id === id);
    if (!found) return;
    setScenarioId(found.id);
    setOriginalCode(found.originalCode);
    setModifiedCode(found.modifiedCode);
    setCompared(false);
  };

  const handleCompare = () => {
    setCompared(true);
    addSession({
      id: `sim-${Date.now()}`,
      title: `What-If: ${active.title}`,
      kind: 'Simulator',
      language: 'JavaScript',
      date: new Date().toISOString(),
      executionStatus: 'Simulated',
      traceId: 'trace-loop-boundary',
      code: modifiedCode,
      output: active.modifiedOutput,
    });
    notify('What-if comparison generated!');
  };

  const diff = computeChangedLines(originalCode, modifiedCode);
  const originalPreview =
    originalCode === active.originalCode
      ? active.originalOutput
      : workspaceService.runDemoCode(originalCode, '[]').output;
  const modifiedPreview =
    modifiedCode === active.modifiedCode
      ? active.modifiedOutput
      : workspaceService.runDemoCode(modifiedCode, '[]').output;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Change One Thing & Observe"
        title="What-If Simulator"
        description="Edit a boundary, condition, or step value side by side and inspect how the outputs and variable paths diverge."
        action={
          <Button onClick={handleCompare}>
            <GitCompareArrows className="h-4 w-4" /> Run Comparison
          </Button>
        }
      />

      {/* Preset Tabs */}
      <div className="flex flex-wrap gap-2">
        {scenarios.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => loadScenario(s.id)}
            className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
              s.id === scenarioId
                ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {/* Side-by-side Editors */}
      <div className="grid gap-4 lg:grid-cols-2">
        <CodeEditor
          value={originalCode}
          onChange={(val) => {
            setOriginalCode(val);
            setCompared(false);
          }}
          height="260px"
          filename="original.js"
          diffRemovedLines={diff.removed}
          headerRight={<Badge variant="default">Baseline</Badge>}
        />
        <CodeEditor
          value={modifiedCode}
          onChange={(val) => {
            setModifiedCode(val);
            setCompared(false);
          }}
          height="260px"
          filename="what-if.js"
          diffAddedLines={diff.added}
          headerRight={<Badge variant="primary">Modified ({diff.added.length} line diff)</Badge>}
        />
      </div>

      {compared && (
        <div className="space-y-5">
          {/* Outputs */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card">
              <p className="text-xs font-bold text-[#64748B]">Original Output (Demo)</p>
              <pre className="mt-2 rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-slate-200">
                {originalPreview}
              </pre>
            </div>
            <div className="rounded-[12px] border border-[#635BDB]/30 bg-white p-4 shadow-card">
              <p className="text-xs font-bold text-[#635BDB]">Modified Output (Demo)</p>
              <pre className="mt-2 rounded-[10px] bg-[#111827] p-3 font-mono text-xs text-emerald-300">
                {modifiedPreview}
              </pre>
            </div>
          </div>

          {/* Changed Variables & Execution Differences */}
          <div className="grid gap-4 lg:grid-cols-12">
            <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5">
              <h2 className="text-sm font-bold text-[#172033]">Changed Variables</h2>
              <div className="mt-3 divide-y divide-[#E5E7EB]">
                {active.changedVariables.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 py-2.5 font-mono text-xs"
                  >
                    <span className="font-semibold text-[#635BDB]">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#64748B]">{item.before}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#64748B]" />
                      <span className="font-bold text-[#16A37A]">{item.after}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-7">
              <h2 className="text-sm font-bold text-[#172033]">Execution Differences</h2>
              <ul className="mt-3 space-y-2 text-xs text-[#64748B]">
                {active.executionDifferences.map((d) => (
                  <li key={d} className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
                    {d}
                  </li>
                ))}
              </ul>

              <div className="mt-4 rounded-[10px] border border-[#635BDB]/20 bg-[#EEF0FF]/60 p-3.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-[#635BDB]">
                  <Sparkles className="h-4 w-4" /> Explanation
                </div>
                <p className="mt-1 leading-relaxed text-[#172033]">{active.explanation}</p>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
