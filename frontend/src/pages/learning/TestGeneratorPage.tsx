import { useState } from 'react';
import { CheckCircle2, Play, Sparkles, TestTube2, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { aiLearningService } from '../../services/mockServices';
import { simulateDemoTestCase } from '../../utils/simulationHelpers';
import { useAppStore } from '../../store/useAppStore';
import type { GeneratedTestCase, TestCaseCategory } from '../../types/domain';
import { cn } from '../../utils/cn';

const CATEGORY_FILTER: Array<{ id: 'all' | TestCaseCategory; label: string }> = [
  { id: 'all', label: 'All Cases' },
  { id: 'normal', label: 'Normal' },
  { id: 'boundary', label: 'Boundary' },
  { id: 'edge', label: 'Edge' },
  { id: 'invalid', label: 'Invalid Input' },
];

export function TestGeneratorPage() {
  const presets = aiLearningService.getTestPresets();
  const notify = useAppStore((s) => s.notify);

  const [presetId, setPresetId] = useState(presets[0].id);
  const currentPreset = presets.find((p) => p.id === presetId) || presets[0];

  const [code, setCode] = useState(currentPreset.code);
  const [cases, setCases] = useState<GeneratedTestCase[]>(currentPreset.cases);
  const [filter, setFilter] = useState<'all' | TestCaseCategory>('all');
  const [generating, setGenerating] = useState(false);

  const selectPreset = (id: string) => {
    const found = presets.find((p) => p.id === id);
    if (!found) return;
    setPresetId(found.id);
    setCode(found.code);
    setCases(found.cases.map((c) => ({ ...c, actualOutput: undefined, status: 'pending' })));
  };

  const handleGenerate = () => {
    setGenerating(true);
    window.setTimeout(() => {
      setCases(
        currentPreset.cases.map((c) => ({ ...c, actualOutput: undefined, status: 'pending' }))
      );
      setGenerating(false);
      notify('Generated normal, boundary, edge, and invalid test cases (demo).');
    }, 500);
  };

  const handleRunCase = (caseId: string) => {
    setCases((prev) =>
      prev.map((tc) => {
        if (tc.id !== caseId) return tc;
        const sim = simulateDemoTestCase(code, tc.input, tc.expectedOutput);
        return { ...tc, actualOutput: sim.actualOutput, status: sim.status };
      })
    );
  };

  const handleRunAll = () => {
    setCases((prev) =>
      prev.map((tc) => {
        const sim = simulateDemoTestCase(code, tc.input, tc.expectedOutput);
        return { ...tc, actualOutput: sim.actualOutput, status: sim.status };
      })
    );
    notify('Executed all test cases in demo simulation mode.');
  };

  const updateExpected = (caseId: string, expectedOutput: string) => {
    setCases((prev) =>
      prev.map((tc) => (tc.id === caseId ? { ...tc, expectedOutput, status: 'pending' } : tc))
    );
  };

  const passed = cases.filter((c) => c.status === 'pass').length;
  const failed = cases.filter((c) => c.status === 'fail').length;
  const pending = cases.filter((c) => c.status === 'pending').length;

  const visibleCases = cases.filter((c) => filter === 'all' || c.category === filter);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Explore Edge & Boundary Behavior"
        title="Test Generator"
        description="Generate normal, boundary, edge, and invalid input cases, edit expected outputs, and run simulated verification."
        action={
          <>
            <Button variant="outline" onClick={handleRunAll} disabled={generating}>
              <Play className="h-4 w-4" /> Run All Cases
            </Button>
            <Button onClick={handleGenerate} disabled={generating}>
              <Sparkles className="h-4 w-4" />
              {generating ? 'Generating…' : 'Generate Test Cases'}
            </Button>
          </>
        }
      />

      {/* Preset Selector & Summary Bar */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#172033]">Function Under Test</h2>
            <div className="flex gap-2">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPreset(p.id)}
                  className={cn(
                    'rounded-[10px] border px-3 py-1 text-xs font-semibold',
                    p.id === presetId
                      ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                      : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
                  )}
                >
                  {p.title}
                </button>
              ))}
            </div>
          </div>

          <CodeEditor value={code} onChange={setCode} height="220px" filename="subject.js" />
        </section>

        <section className="flex flex-col justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                <TestTube2 className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#172033]">Test Case Summary</h2>
                <p className="text-xs text-[#64748B]">Simulated demo runner</p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-[10px] border border-[#16A37A]/20 bg-[#ECFDF5] p-3">
                <p className="text-xl font-bold text-[#16A37A]">{passed}</p>
                <p className="text-[11px] font-medium text-[#172033]">Passed</p>
              </div>
              <div className="rounded-[10px] border border-red-200 bg-red-50 p-3">
                <p className="text-xl font-bold text-red-600">{failed}</p>
                <p className="text-[11px] font-medium text-[#172033]">Failed</p>
              </div>
              <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                <p className="text-xl font-bold text-[#64748B]">{pending}</p>
                <p className="text-[11px] font-medium text-[#172033]">Pending</p>
              </div>
            </div>
          </div>

          <p className="mt-4 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-[11px] leading-relaxed text-[#64748B]">
            Edit any <strong className="text-[#172033]">Expected Output</strong> field to test mismatch detection, then click <strong className="text-[#172033]">Run Case</strong>.
          </p>
        </section>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {CATEGORY_FILTER.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'rounded-[10px] border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filter === tab.id
                ? 'border-[#635BDB] bg-[#635BDB] text-white'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {generating ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleCases.map((tc) => (
            <article
              key={tc.id}
              className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      tc.category === 'normal'
                        ? 'primary'
                        : tc.category === 'boundary'
                        ? 'warning'
                        : tc.category === 'edge'
                        ? 'secondary'
                        : 'danger'
                    }
                    className="capitalize"
                  >
                    {tc.category}
                  </Badge>
                  <h3 className="text-sm font-bold text-[#172033]">{tc.label}</h3>
                </div>

                {tc.status === 'pass' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A37A]">
                    <CheckCircle2 className="h-4 w-4" /> Pass
                  </span>
                )}
                {tc.status === 'fail' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600">
                    <XCircle className="h-4 w-4" /> Fail
                  </span>
                )}
              </div>

              <p className="mt-1.5 text-xs text-[#64748B]">{tc.rationale}</p>

              <div className="mt-3 rounded-[10px] bg-[#111827] px-3 py-2 font-mono text-xs text-slate-200">
                input = {tc.input}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#64748B]">
                    Expected Output
                  </label>
                  <input
                    type="text"
                    value={tc.expectedOutput}
                    onChange={(e) => updateExpected(tc.id, e.target.value)}
                    className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
                  />
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-[#64748B]">
                    Actual Output (Demo)
                  </span>
                  <div className="mt-1 flex h-9 items-center rounded-[8px] border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 font-mono text-xs text-[#172033]">
                    {tc.actualOutput ?? 'Not run yet'}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex justify-end">
                <Button variant="outline" size="sm" onClick={() => handleRunCase(tc.id)}>
                  <Play className="h-3.5 w-3.5" /> Run Case
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
