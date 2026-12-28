import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { TEST_SUITE_TEMPLATES } from '../../data/starterTemplates';
import { codingApi, tutorApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import type { GeneratedTestCase, TestSuiteTemplate } from '../../types/domain';
import { formatRelativeDate } from '../../utils/format';

function normalizeCaseCategory(cat?: string): GeneratedTestCase['category'] {
  if (cat === 'boundary' || cat === 'edge' || cat === 'invalid') return cat;
  return 'normal';
}

function parseInputJsonArray(raw: string): unknown[] {
  const trimmed = raw.trim() || '[]';
  const parsed = JSON.parse(trimmed);
  return Array.isArray(parsed) ? parsed : [parsed];
}

export function TestGeneratorPage() {
  const settings = useAppStore((s) => s.settings);
  const testRuns = useAppStore((s) => s.testRuns);
  const loadingTests = useAppStore((s) => Boolean(s.loading.tests));
  const testsError = useAppStore((s) => s.errors.tests);
  const fetchTestRuns = useAppStore((s) => s.fetchTestRuns);
  const saveTestRun = useAppStore((s) => s.saveTestRun);
  const deleteTestRun = useAppStore((s) => s.deleteTestRun);
  const notify = useAppStore((s) => s.notify);

  const [preset, setPreset] = useState<TestSuiteTemplate>(TEST_SUITE_TEMPLATES[0]);
  const [code, setCode] = useState(TEST_SUITE_TEMPLATES[0].code);
  const [cases, setCases] = useState<GeneratedTestCase[]>([]);
  const [aiModeNote, setAiModeNote] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    void fetchTestRuns();
  }, [fetchTestRuns]);

  const selectPreset = (next: TestSuiteTemplate) => {
    setPreset(next);
    setCode(next.code);
    setCases([]);
    setActionError(null);
    setAiModeNote(null);
  };

  const handleGenerate = async () => {
    if (!code.trim()) return;
    setGenerating(true);
    setActionError(null);
    setAiModeNote(null);
    try {
      const res = await tutorApi.invokeAi('tests', {
        code,
        topic: preset.title,
      });

      const generated = Array.isArray(res.tests) ? res.tests : [];
      if (generated.length === 0) {
        setActionError('AI service did not return structured test cases for this snippet.');
        return;
      }

      const mapped: GeneratedTestCase[] = generated.map((item, idx) => {
        const category = normalizeCaseCategory(item.category);
        const inputStr =
          typeof item.input === 'string' ? item.input : JSON.stringify(item.input ?? []);
        const expectedStr =
          typeof item.expected === 'string'
            ? item.expected
            : JSON.stringify(item.expected ?? '');
        const expectedVerified = item.expectedVerified !== false;

        return {
          id: `tc-${Date.now()}-${idx + 1}`,
          category,
          label: item.label || `${category} case #${idx + 1}`,
          input: inputStr,
          expectedOutput: expectedStr,
          status: 'pending',
          rationale: item.rationale || res.explanation || '',
          expectedVerified,
        };
      });

      setCases(mapped);
      if (res.mode === 'local_retrieval' || mapped.some((c) => !c.expectedVerified)) {
        setAiModeNote(
          res.explanation ||
            'Starter inputs generated without an LLM key. Set expected outputs below or run cases in the browser sandbox to capture actual output.'
        );
      }
      notify(`Loaded ${mapped.length} test case(s) from AI service.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Test case generation request failed.';
      setActionError(msg);
      notify(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleUpdateExpected = (id: string, expectedOutput: string) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, expectedOutput, expectedVerified: true, status: 'pending' } : c
      )
    );
  };

  const handleRunSuite = async () => {
    if (cases.length === 0) return;
    setRunning(true);
    setActionError(null);
    try {
      const updatedCases: GeneratedTestCase[] = [];
      for (const tc of cases) {
        let parsedInput: unknown[] = [];
        try {
          parsedInput = parseInputJsonArray(tc.input);
        } catch {
          updatedCases.push({
            ...tc,
            actualOutput: 'InputError: invalid JSON input array',
            status: 'fail',
          });
          continue;
        }

        const execRes = await codingApi.executeCode({
          code,
          input: parsedInput,
          includeTrace: false,
          title: `${preset.title} (${tc.label})`,
          kind: 'Playground',
          language: 'JavaScript',
        });

        const actual = execRes.ok ? execRes.output : `Error: ${execRes.error || 'failed'}`;
        const hasConcreteExpected =
          tc.expectedVerified !== false &&
          tc.expectedOutput.trim() !== '' &&
          tc.expectedOutput !== 'Review expected output against your program';

        const status: GeneratedTestCase['status'] = !execRes.ok
          ? 'fail'
          : hasConcreteExpected
          ? actual.trim() === tc.expectedOutput.trim()
            ? 'pass'
            : 'fail'
          : 'pending';

        updatedCases.push({
          ...tc,
          actualOutput: actual,
          status,
        });
      }

      setCases(updatedCases);
      await saveTestRun({
        title: preset.title,
        code,
        cases: updatedCases,
      });
      notify('Executed test suite via Express execution API and saved run to Supabase.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Test suite execution failed.';
      setActionError(msg);
      notify(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  const passedCount = cases.filter((c) => c.status === 'pass').length;
  const failedCount = cases.filter((c) => c.status === 'fail').length;
  const evaluated = passedCount + failedCount > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI Test Synthesis"
        title="Test Generator"
        description="Generate normal, boundary, edge, and invalid test cases via the AI service and execute them against the backend runtime."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void handleGenerate()} disabled={generating || running}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-[#635BDB]" />}
              {generating ? 'Generating…' : 'Generate Test Cases'}
            </Button>
            <Button onClick={() => void handleRunSuite()} disabled={cases.length === 0 || running}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {running ? 'Running Suite…' : 'Run Test Suite'}
            </Button>
          </div>
        }
      />

      {(testsError || actionError) && (
        <ApiErrorBanner
          message={actionError || testsError || 'Unable to load test suite records.'}
          onRetry={() => void fetchTestRuns()}
        />
      )}

      <div className="flex flex-wrap gap-2">
        {TEST_SUITE_TEMPLATES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectPreset(item)}
            className={`rounded-[10px] border px-3.5 py-2 font-mono text-xs font-semibold transition-colors ${
              item.id === preset.id
                ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <CodeEditor
            value={code}
            onChange={setCode}
            filename={`${preset.id}.js`}
            themeMode={settings.editorTheme}
            fontSize={settings.editorFontSize}
            height="340px"
          />
        </div>

        <section className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Generated Test Suite</h2>
              <p className="text-xs text-[#64748B]">
                {cases.length} case(s) ·{' '}
                {evaluated
                  ? `${passedCount} passed, ${failedCount} failed`
                  : cases.length > 0
                  ? 'Click Run Test Suite to evaluate in browser sandbox'
                  : 'No cases generated yet'}
              </p>
            </div>
            {evaluated && (
              <Badge variant={failedCount === 0 ? 'success' : 'warning'}>
                {passedCount}/{cases.length} Passing
              </Badge>
            )}
          </div>

          {aiModeNote && (
            <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {aiModeNote}
            </p>
          )}

          {cases.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="h-5 w-5" />}
              title="No test cases generated yet"
              description="Click Generate Test Cases above to query the AI service for normal, boundary, edge, and invalid inputs."
            />
          ) : (
            <div className="space-y-2.5">
              {cases.map((tc) => (
                <div
                  key={tc.id}
                  className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          tc.category === 'normal'
                            ? 'primary'
                            : tc.category === 'boundary'
                            ? 'secondary'
                            : tc.category === 'edge'
                            ? 'warning'
                            : 'danger'
                        }
                        className="uppercase"
                      >
                        {tc.category}
                      </Badge>
                      <span className="font-semibold text-[#172033]">{tc.label}</span>
                    </div>

                    {tc.status === 'pass' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#16A37A]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Pass
                      </span>
                    ) : tc.status === 'fail' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                        <XCircle className="h-3.5 w-3.5" /> Fail
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#64748B]">
                        <FlaskConical className="h-3.5 w-3.5" /> Pending
                      </span>
                    )}
                  </div>

                  <div className="mt-2 grid gap-2 font-mono text-[11px] sm:grid-cols-3">
                    <div className="rounded bg-white px-2.5 py-1.5 text-[#172033]">
                      <span className="text-[#64748B]">Input: </span>
                      {tc.input}
                    </div>
                    <div className="rounded bg-white px-2.5 py-1.5 text-[#172033]">
                      <label className="text-[#64748B]">Expected: </label>
                      <input
                        type="text"
                        aria-label={`Expected output for ${tc.label}`}
                        value={tc.expectedOutput}
                        onChange={(e) => handleUpdateExpected(tc.id, e.target.value)}
                        className="w-full border-b border-dashed border-[#CBD5E1] bg-transparent text-[#172033] outline-none focus:border-[#635BDB]"
                      />
                    </div>
                    <div className="rounded bg-white px-2.5 py-1.5 text-[#172033]">
                      <span className="text-[#64748B]">Actual: </span>
                      {tc.actualOutput ?? '—'}
                    </div>
                  </div>

                  {tc.rationale && <p className="mt-1.5 text-[11px] text-[#64748B]">{tc.rationale}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#172033]">Saved Test Runs</h2>
          <Badge variant="default">{testRuns.length}</Badge>
        </div>
        {loadingTests && testRuns.length === 0 ? (
          <LoadingSkeleton rows={3} />
        ) : testRuns.length === 0 ? (
          <EmptyState
            icon={<FlaskConical className="h-5 w-5" />}
            title="No saved test runs yet"
            description="Run a generated test suite above to persist pass/fail results to your Supabase history."
          />
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {testRuns.map((run) => (
              <div key={run.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <span className="font-semibold text-[#172033]">{run.title}</span>
                  <span className="ml-2 text-[#64748B]">
                    {run.passedCount} passed · {run.failedCount} failed ({run.cases.length} cases)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#64748B]">{formatRelativeDate(run.createdAt)}</span>
                  <button
                    type="button"
                    aria-label={`Delete test run ${run.title}`}
                    onClick={() => void deleteTestRun(run.id)}
                    className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
