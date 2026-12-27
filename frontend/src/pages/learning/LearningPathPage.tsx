import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Compass, Loader2, Play, Sparkles } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { STARTER_PROGRAMS } from '../../data/starterTemplates';
import { useAppStore } from '../../store/useAppStore';

export function LearningPathPage() {
  const topics = useAppStore((s) => s.learningTopics);
  const loadingTopics = useAppStore((s) => Boolean(s.loading.learningTopics));
  const topicsError = useAppStore((s) => s.errors.learningTopics);
  const fetchLearningTopics = useAppStore((s) => s.fetchLearningTopics);
  const toggleExerciseCompletion = useAppStore((s) => s.toggleExerciseCompletion);
  const setPlaygroundDraft = useAppStore((s) => s.setPlaygroundDraft);
  const notify = useAppStore((s) => s.notify);

  const [pendingExerciseId, setPendingExerciseId] = useState<string | null>(null);

  useEffect(() => {
    if (topics.length === 0 && !loadingTopics) {
      void fetchLearningTopics();
    }
  }, [topics.length, loadingTopics, fetchLearningTopics]);

  const completedExercises = topics.reduce(
    (sum, t) => sum + t.exercises.filter((e) => e.completed).length,
    0
  );
  const totalExercises = topics.reduce((sum, t) => sum + t.exercises.length, 0);
  const overallProgress = totalExercises
    ? Math.round((completedExercises / totalExercises) * 100)
    : 0;
  const recommended = topics.find((t) => t.recommendedNext) || topics.find((t) => t.progress < 100);

  const handleToggleExercise = async (exerciseId: string, nextCompleted: boolean) => {
    setPendingExerciseId(exerciseId);
    try {
      await toggleExerciseCompletion(exerciseId, nextCompleted);
      notify('Learning progress updated in Supabase.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save exercise progress.', 'error');
    } finally {
      setPendingExerciseId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personalized Roadmap"
        title="Learning Path"
        description="Work through core JavaScript topics step-by-step with real Supabase completion tracking."
        action={
          <div className="flex items-center gap-3 rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-2 text-xs shadow-card">
            <span className="text-[#64748B]">Overall Mastery</span>
            <span className="text-sm font-bold text-[#635BDB]">{overallProgress}%</span>
          </div>
        }
      />

      {topicsError && (
        <ApiErrorBanner message={topicsError} onRetry={() => void fetchLearningTopics()} />
      )}

      {recommended && (
        <div className="flex flex-col justify-between gap-4 rounded-[12px] border border-[#635BDB]/30 bg-[#EEF0FF]/70 p-5 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#635BDB]">
              <Sparkles className="h-3.5 w-3.5" /> Recommended Next Topic
            </span>
            <h2 className="mt-1 text-lg font-bold text-[#172033]">{recommended.title}</h2>
            <p className="mt-1 text-xs text-[#64748B]">{recommended.description}</p>
          </div>
          <Link to="/playground">
            <Button>
              <Play className="h-4 w-4" /> Practice in Playground
            </Button>
          </Link>
        </div>
      )}

      {loadingTopics && topics.length === 0 ? (
        <LoadingSkeleton rows={5} />
      ) : topics.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-6 w-6" />}
          title="No learning progress yet"
          description="No curriculum topics were returned from your backend catalog. Verify Supabase migrations and seed data are applied."
          action={
            <Button variant="outline" onClick={() => void fetchLearningTopics()}>
              Retry Loading Roadmap
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {topics.map((topic, index) => (
            <section
              key={topic.id}
              className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#64748B]">0{index + 1}</span>
                    <h3 className="text-base font-bold text-[#172033]">{topic.title}</h3>
                    <Badge variant={topic.difficulty === 'Beginner' ? 'default' : 'secondary'}>
                      {topic.difficulty}
                    </Badge>
                    <Badge
                      variant={
                        topic.status === 'Completed'
                          ? 'success'
                          : topic.status === 'In Progress'
                          ? 'primary'
                          : 'default'
                      }
                    >
                      {topic.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">{topic.description}</p>
                </div>

                <div className="min-w-[160px] text-right">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#172033] sm:justify-end sm:gap-2">
                    <span className="text-[#64748B]">Progress</span>
                    <span>{topic.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#E5E7EB]">
                    <div
                      className="h-full rounded-full bg-[#635BDB] transition-all"
                      style={{ width: `${topic.progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {topic.exercises.map((ex) => {
                  const busy = pendingExerciseId === ex.id;
                  return (
                    <div
                      key={ex.id}
                      className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5"
                    >
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleExercise(ex.id, !ex.completed)}
                        className="flex flex-1 items-center gap-2 text-left text-xs disabled:opacity-60"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#635BDB]" />
                        ) : ex.completed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A37A]" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                        )}
                        <span
                          className={
                            ex.completed ? 'font-medium text-[#64748B] line-through' : 'font-medium text-[#172033]'
                          }
                        >
                          {ex.title}
                        </span>
                      </button>

                      {ex.sampleId && (
                        <Link
                          to="/playground"
                          onClick={() => {
                            const sample = STARTER_PROGRAMS.find((s) => s.id === ex.sampleId);
                            if (sample) {
                              setPlaygroundDraft(
                                sample.code,
                                sample.title,
                                sample.filename,
                                sample.defaultInput
                              );
                            }
                          }}
                          className="text-[11px] font-semibold text-[#635BDB] hover:underline"
                        >
                          Code
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
