import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  GitBranch,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { PREDICTION_PROMPTS } from '../../data/starterTemplates';
import { codingApi, tutorApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import type { PredictionPrompt, PredictionRecord } from '../../types/domain';
import { formatRelativeDate } from '../../utils/format';

export function PredictPage() {
  const settings = useAppStore((s) => s.settings);
  const predictions = useAppStore((s) => s.predictions);
  const loadingPredictions = useAppStore((s) => Boolean(s.loading.predictions));
  const predictionsError = useAppStore((s) => s.errors.predictions);
  const fetchPredictions = useAppStore((s) => s.fetchPredictions);
  const submitPrediction = useAppStore((s) => s.submitPrediction);
  const notify = useAppStore((s) => s.notify);

  const [challenge, setChallenge] = useState<PredictionPrompt>(PREDICTION_PROMPTS[0]);
  const [code, setCode] = useState(PREDICTION_PROMPTS[0].code);
  const [userPrediction, setUserPrediction] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionRecord | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);

  useEffect(() => {
    void fetchPredictions();
  }, [fetchPredictions]);

  const selectChallenge = (next: PredictionPrompt) => {
    setChallenge(next);
    setCode(next.code);
    setUserPrediction('');
    setResult(null);
    setSubmitError(null);
    setAiExplanation(null);
    setAiError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userPrediction.trim()) {
      setSubmitError('Write your predicted output before submitting.');
      return;
    }
    if (!code.trim()) {
      setSubmitError('Code cannot be empty.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setAiExplanation(null);
    setAiError(null);

    try {
      const execRes = await codingApi.executeCode({
        code,
        input: [],
        includeTrace: true,
        title: challenge.title,
        kind: 'Prediction',
        language: 'JavaScript',
      });
      const actualOutput = execRes.output;
      const correct = execRes.ok && userPrediction.trim() === actualOutput.trim();

      const evaluated = await submitPrediction({
        challengeSlug: challenge.id,
        title: challenge.title,
        code,
        userPrediction: userPrediction.trim(),
        actualOutput,
        correct,
        concept: challenge.concept,
        language: 'JavaScript',
        steps: execRes.trace as unknown as Array<Record<string, unknown>>,
        truncated: execRes.truncated,
        errorMessage: execRes.error ?? null,
      });
      setResult(evaluated);
      notify(
        evaluated.correct
          ? 'Prediction matched runtime output!'
          : 'Prediction did not match — review the actual execution output.',
        evaluated.correct ? 'success' : 'info'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to evaluate prediction.';
      setSubmitError(msg);
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExplainResult = async () => {
    if (!result) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await tutorApi.invokeAi('explain', {
        code: result.code,
        topic: result.concept,
        question: `Why did this program output ${JSON.stringify(result.actualOutput)} instead of ${JSON.stringify(result.userPrediction)}?`,
      });
      setAiExplanation(res.explanation || 'No explanation returned.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI explanation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const accuracyPct = predictions.length
    ? Math.round((predictions.filter((p) => p.correct).length / predictions.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Predict-Before-Run Learning"
        title="Predict Output"
        description="Form a mental model and commit your prediction first. Actual output stays hidden until isolated browser sandbox execution evaluates your submission."
        action={
          <div className="flex items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#172033]">
            <Target className="h-4 w-4 text-[#635BDB]" />
            Recorded Accuracy: <span className="text-[#16A37A]">{accuracyPct}%</span>
          </div>
        }
      />

      {predictionsError && (
        <ApiErrorBanner message={predictionsError} onRetry={() => void fetchPredictions()} />
      )}

      <div className="flex flex-wrap gap-2">
        {PREDICTION_PROMPTS.map((item) => {
          const active = item.id === challenge.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectChallenge(item)}
              className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {item.title} · <span className="opacity-75">{item.concept}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <CodeEditor
            value={code}
            onChange={(next) => {
              setCode(next);
              setResult(null);
            }}
            filename={`${challenge.id}.js`}
            themeMode={settings.editorTheme}
            fontSize={settings.editorFontSize}
            height="320px"
            headerRight={<Badge variant="primary">{challenge.difficulty}</Badge>}
          />
        </div>

        <div className="space-y-4 lg:col-span-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card"
          >
            <div className="mb-3 flex items-center justify-between">
              <label htmlFor="prediction-input" className="text-sm font-bold text-[#172033]">
                Your Predicted Console Output
              </label>
              <Badge variant="default">{challenge.concept}</Badge>
            </div>

            <textarea
              id="prediction-input"
              rows={4}
              value={userPrediction}
              onChange={(e) => {
                setUserPrediction(e.target.value);
                setSubmitError(null);
              }}
              placeholder="Enter exact console output line by line…"
              className="w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 font-mono text-sm text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
            />
            {submitError && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{submitError}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                <Eye className="h-3.5 w-3.5" /> Evaluated safely in isolated browser sandbox
              </span>
              <div className="flex gap-2">
                {result && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => selectChallenge(challenge)}
                  >
                    <RotateCcw className="h-4 w-4" /> Try Again
                  </Button>
                )}
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {submitting ? 'Evaluating…' : 'Submit Prediction'}
                </Button>
              </div>
            </div>
          </form>

          {result ? (
            <div className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {result.correct ? (
                    <CheckCircle2 className="h-5 w-5 text-[#16A37A]" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600" />
                  )}
                  <span className="text-sm font-bold text-[#172033]">
                    {result.correct ? 'Exact Output Match' : 'Output Mismatch Detected'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={result.correct ? 'success' : 'danger'}>
                    {result.correct ? 'Correct' : 'Incorrect'}
                  </Badge>
                  {result.traceId && (
                    <Link to={`/visualizer/${result.traceId}`}>
                      <Button size="sm" variant="outline">
                        <GitBranch className="h-3.5 w-3.5 text-[#635BDB]" /> Inspect Trace
                      </Button>
                    </Link>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Your Prediction
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-xs text-[#172033]">
                    {result.userPrediction}
                  </pre>
                </div>
                <div className="rounded-[10px] border border-[#1F2937] bg-[#111827] p-3 text-emerald-300">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Actual Sandbox Output
                  </p>
                  <pre className="mt-1 whitespace-pre-wrap font-mono text-xs">
                    {result.actualOutput || '(no stdout emitted)'}
                  </pre>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={aiLoading}
                  onClick={() => void handleExplainResult()}
                >
                  {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {aiLoading ? 'Generating Explanation…' : 'Ask AI Why This Output Happened'}
                </Button>
              </div>

              {aiError && <ApiErrorBanner title="AI Explanation Unavailable" message={aiError} />}

              {aiExplanation && (
                <div className="rounded-[10px] border border-[#635BDB]/20 bg-[#EEF0FF]/45 p-3.5">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#635BDB]">
                    <Sparkles className="h-3.5 w-3.5" /> AI Explanation
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#172033]">
                    {aiExplanation}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[12px] border border-dashed border-[#E5E7EB] bg-white p-5 text-xs text-[#64748B]">
              Actual output stays hidden until you submit a prediction so you test your own mental trace first.
            </div>
          )}
        </div>
      </div>

      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#172033]">Prediction History</h2>
          <Badge variant="default">{predictions.length} recorded</Badge>
        </div>
        {loadingPredictions && predictions.length === 0 ? (
          <LoadingSkeleton rows={3} />
        ) : predictions.length === 0 ? (
          <EmptyState
            icon={<Target className="h-5 w-5" />}
            title="No prediction attempts yet"
            description="Submit your first prediction above to build your personal prediction history."
          />
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {predictions.slice(0, 6).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <span className="font-semibold text-[#172033]">{item.title}</span>
                  <span className="ml-2 text-[#64748B]">
                    Predicted: <code className="font-mono">{item.userPrediction}</code> · Actual:{' '}
                    <code className="font-mono">{item.actualOutput}</code>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#64748B]">{formatRelativeDate(item.createdAt)}</span>
                  <Badge variant={item.correct ? 'success' : 'danger'}>
                    {item.correct ? 'Correct' : 'Incorrect'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
