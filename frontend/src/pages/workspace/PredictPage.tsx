import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CheckCircle2, ShieldCheck, Sparkles, Target, XCircle } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { CodeEditor } from '../../components/editor/CodeEditor';
import { workspaceService } from '../../services/mockServices';
import { useAppStore } from '../../store/useAppStore';

export function PredictPage() {
  const challenges = workspaceService.getPredictionChallenges();
  const predictions = useAppStore((s) => s.predictions);
  const addPrediction = useAppStore((s) => s.addPrediction);
  const addSession = useAppStore((s) => s.addSession);
  const notify = useAppStore((s) => s.notify);

  const [challengeId, setChallengeId] = useState(challenges[0].id);
  const challenge = challenges.find((c) => c.id === challengeId) || challenges[0];
  const [code, setCode] = useState(challenge.code);
  const [userPrediction, setUserPrediction] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<{
    correct: boolean;
    userPrediction: string;
    actualOutput: string;
    explanation: string;
  } | null>(null);

  const selectChallenge = (nextId: string) => {
    const found = challenges.find((c) => c.id === nextId);
    if (!found) return;
    setChallengeId(found.id);
    setCode(found.code);
    setUserPrediction('');
    setSubmittedRecord(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userPrediction.trim()) return;

    const actual = challenge.expectedOutput;
    const isCorrect = userPrediction.trim() === actual.trim();

    setSubmittedRecord({
      correct: isCorrect,
      userPrediction: userPrediction.trim(),
      actualOutput: actual,
      explanation: challenge.explanation,
    });

    addPrediction({
      id: `pred-${Date.now()}`,
      challengeId: challenge.id,
      title: challenge.title,
      code,
      userPrediction: userPrediction.trim(),
      actualOutput: actual,
      correct: isCorrect,
      concept: challenge.concept,
      createdAt: new Date().toISOString(),
      explanation: challenge.explanation,
    });

    addSession({
      id: `sess-pred-${Date.now()}`,
      title: challenge.title,
      kind: 'Prediction',
      language: 'JavaScript',
      date: new Date().toISOString(),
      predictionResult: isCorrect ? 'Correct' : 'Incorrect',
      executionStatus: 'Simulated',
      traceId: challenge.traceId,
      code,
      output: actual,
    });

    notify(
      isCorrect ? 'Spot on! Your prediction matched.' : 'Mismatch recorded — review the trace insight!',
      isCorrect ? 'success' : 'info'
    );
  };

  const totalAccuracy = predictions.length
    ? Math.round((predictions.filter((p) => p.correct).length / predictions.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Predict Before You Run"
        title="Predict Output"
        description="Commit to your expected program output first. Demo output remains locked until you submit."
        action={
          <div className="flex items-center gap-3">
            <div className="rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs">
              Session Accuracy: <strong className="text-[#635BDB]">{totalAccuracy}%</strong> (
              {predictions.length} attempts)
            </div>
          </div>
        }
      />

      {/* Challenge Selector */}
      <div className="flex flex-wrap gap-2">
        {challenges.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => selectChallenge(c.id)}
            className={`rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
              c.id === challengeId
                ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
            }`}
          >
            {c.title} · <span className="opacity-75">{c.concept}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Code & Prediction Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">{challenge.title}</h2>
              <p className="text-xs text-[#64748B]">
                {challenge.difficulty} · {challenge.concept}
              </p>
            </div>
            <Badge variant="primary">
              <ShieldCheck className="h-3 w-3" /> Output Hidden
            </Badge>
          </div>

          <CodeEditor
            value={code}
            onChange={setCode}
            height="240px"
            filename="challenge.js"
          />

          <div>
            <label htmlFor="predict-textarea" className="block text-xs font-semibold text-[#172033]">
              What exact console output do you predict?
            </label>
            <textarea
              id="predict-textarea"
              required
              rows={3}
              value={userPrediction}
              onChange={(e) => setUserPrediction(e.target.value)}
              placeholder={'Type exact console lines...\ne.g. 10'}
              className="mt-1.5 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 font-mono text-xs text-[#172033] outline-none focus:border-[#635BDB] focus:bg-white"
            />
          </div>

          <Button type="submit" disabled={!userPrediction.trim()} className="w-full">
            <Target className="h-4 w-4" /> Submit Prediction & Reveal Demo Output
          </Button>
        </form>

        {/* Right: Locked or Revealed Result */}
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Verification & AI Explanation</h2>
              <p className="text-xs text-[#64748B]">
                Side-by-side comparison unlocks after submission
              </p>
            </div>
            {submittedRecord && (
              <Badge variant={submittedRecord.correct ? 'success' : 'warning'}>
                {submittedRecord.correct ? 'Correct' : 'Incorrect'}
              </Badge>
            )}
          </div>

          {!submittedRecord ? (
            <EmptyState
              icon={<ShieldCheck className="h-5 w-5" />}
              title="Demo Output Locked"
              description="Write your predicted console output on the left and submit to compare against the verified demo output."
            />
          ) : (
            <div className="space-y-4">
              <div
                className={`flex items-center gap-3 rounded-[12px] border p-4 ${
                  submittedRecord.correct
                    ? 'border-[#16A37A]/25 bg-[#ECFDF5] text-[#16A37A]'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {submittedRecord.correct ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-bold">
                    {submittedRecord.correct
                      ? 'Prediction matched actual demo output!'
                      : 'Prediction differed from actual demo output'}
                  </p>
                  <p className="text-xs opacity-90">
                    {submittedRecord.correct
                      ? 'Your mental trace aligned with the simulated runtime.'
                      : 'Compare line-by-line execution below to see where your expectation diverged.'}
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold uppercase text-[#64748B]">Your Prediction</p>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-[#172033]">
                    {submittedRecord.userPrediction}
                  </pre>
                </div>
                <div className="rounded-[10px] border border-[#16A37A]/25 bg-[#ECFDF5]/40 p-3">
                  <p className="text-[11px] font-semibold uppercase text-[#16A37A]">
                    Actual Demo Output
                  </p>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-xs font-semibold text-[#172033]">
                    {submittedRecord.actualOutput}
                  </pre>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#635BDB]/20 bg-[#EEF0FF]/60 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#635BDB]">
                  <Sparkles className="h-4 w-4" /> AI Explanation Card (Demo)
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#172033]">
                  {submittedRecord.explanation}
                </p>
              </div>

              <Link
                to={`/visualizer/${challenge.traceId}`}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[#172033] text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Activity className="h-4 w-4" /> Replay Step-by-Step Trace
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
