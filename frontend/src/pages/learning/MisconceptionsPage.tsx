import { useEffect, useMemo, useState } from 'react';
import { BrainCircuit, Loader2, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { MisconceptionCard } from '../../features/misconceptions/MisconceptionCard';
import { assessmentApi, tutorApi } from '../../services/apiService';
import { useAppStore } from '../../store/useAppStore';
import type { AiTaskResponse, MisconceptionCategory } from '../../types/domain';

const FILTERS: { id: 'all' | MisconceptionCategory; label: string }[] = [
  { id: 'all', label: 'All Concepts' },
  { id: 'loops', label: 'Loops' },
  { id: 'variables', label: 'Variables' },
  { id: 'conditions', label: 'Conditions' },
  { id: 'functions', label: 'Functions' },
  { id: 'arrays', label: 'Arrays' },
];

export function MisconceptionsPage() {
  const misconceptions = useAppStore((s) => s.misconceptions);
  const loadingMis = useAppStore((s) => Boolean(s.loading.misconceptions));
  const misError = useAppStore((s) => s.errors.misconceptions);
  const fetchMisconceptions = useAppStore((s) => s.fetchMisconceptions);
  const updateMisconceptionStatus = useAppStore((s) => s.updateMisconceptionStatus);
  const notify = useAppStore((s) => s.notify);

  const [category, setCategory] = useState<'all' | MisconceptionCategory>('all');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<AiTaskResponse | null>(null);

  useEffect(() => {
    void fetchMisconceptions();
  }, [fetchMisconceptions]);

  const filtered = useMemo(
    () =>
      category === 'all'
        ? misconceptions
        : misconceptions.filter((item) => item.category === category),
    [misconceptions, category]
  );

  const handleScanAttempts = async () => {
    setScanning(true);
    setScanError(null);
    try {
      const predPage = await assessmentApi.listPredictions(30);
      const historyPayload = predPage.items.map((p) => ({
        title: p.title,
        correct: p.correct,
        concepts: p.concepts?.length ? p.concepts : [p.concept],
      }));
      const res = await tutorApi.invokeAi('misconceptions', {
        history: historyPayload,
      });
      setScanSummary(res);
      notify('Completed misconception analysis from recorded prediction history.', 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze prediction attempts.';
      setScanError(msg);
      notify(msg, 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleStatusChange = async (id: string, status: 'Needs Review' | 'Improving' | 'Resolved') => {
    try {
      await updateMisconceptionStatus(id, status);
      notify(`Updated misconception status to ${status}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update misconception.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Concept Gap Diagnostics"
        title="Misconception Detector"
        description="Review misconception signals saved in your account and analyze repeated patterns across your real prediction attempts."
        action={
          <Button variant="outline" onClick={() => void handleScanAttempts()} disabled={scanning}>
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {scanning ? 'Analyzing Attempts…' : 'Analyze Prediction History'}
          </Button>
        }
      />

      {(misError || scanError) && (
        <ApiErrorBanner
          message={scanError || misError || 'Unable to load misconception records.'}
          onRetry={() => void fetchMisconceptions()}
        />
      )}

      {scanSummary && (
        <section className="rounded-[12px] border border-[#635BDB]/25 bg-[#EEF0FF]/45 p-4 shadow-card">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#635BDB]">AI Diagnostic Signal Summary</span>
            {scanSummary.mode === 'local_retrieval' && (
              <Badge variant="default">Pattern Analysis (No LLM Key)</Badge>
            )}
          </div>
          {scanSummary.explanation && (
            <p className="text-xs leading-relaxed text-[#172033]">{scanSummary.explanation}</p>
          )}
          {scanSummary.evidence && scanSummary.evidence.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs text-[#64748B]">
              {scanSummary.evidence.map((ev) => (
                <li key={ev}>• {ev}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = category === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategory(f.id)}
              className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {loadingMis && misconceptions.length === 0 ? (
        <LoadingSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BrainCircuit className="h-6 w-6" />}
          title="No misconceptions recorded for this filter"
          description="Submit output predictions and run code to log learning signals, or click Analyze Prediction History above."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((item) => (
            <MisconceptionCard
              key={item.id}
              item={item}
              onStatusChange={(id, status) => void handleStatusChange(id, status)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
