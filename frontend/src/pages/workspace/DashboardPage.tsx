import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Code2,
  Flame,
  History,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { ChartCard } from '../../components/charts/ChartCard';
import { ActivityChart } from '../../components/charts/ActivityChart';
import { AccuracyChart } from '../../components/charts/AccuracyChart';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { useAppStore } from '../../store/useAppStore';
import { formatRelativeDate } from '../../utils/format';

export function DashboardPage() {
  const profile = useAppStore((s) => s.profile);
  const progress = useAppStore((s) => s.progress);
  const sessions = useAppStore((s) => s.sessions);
  const learningTopics = useAppStore((s) => s.learningTopics);
  const loading = useAppStore((s) => s.loading);
  const errors = useAppStore((s) => s.errors);
  const fetchProgress = useAppStore((s) => s.fetchProgress);
  const fetchSessions = useAppStore((s) => s.fetchSessions);
  const fetchLearningTopics = useAppStore((s) => s.fetchLearningTopics);
  const setPlaygroundDraft = useAppStore((s) => s.setPlaygroundDraft);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  const reloadDashboard = () => {
    void Promise.allSettled([fetchProgress(), fetchSessions(), fetchLearningTopics()]);
  };

  const totalSessions = progress?.totalSessions ?? 0;
  const completedExercises = progress?.completedExercises ?? 0;
  const totalPredictions = progress?.totalPredictions ?? 0;
  const correctPredictions = progress?.correctPredictions ?? 0;
  const predictionAccuracy = progress?.predictionAccuracy ?? 0;
  const streakDays = progress?.streakDays ?? 0;

  const weeklyActivity = progress?.weeklyActivity ?? [];
  const accuracyTrendData = (progress?.accuracyTrend ?? []).map((item) => ({
    week: item.period,
    accuracy: item.accuracy,
  }));
  const strongConcepts = progress?.strongConcepts ?? [];
  const improvementConcepts = progress?.improvementConcepts ?? [];

  const recommendedExercises = learningTopics
    .flatMap((topic) =>
      topic.exercises
        .filter((ex) => !ex.completed)
        .map((ex) => ({
          id: ex.id,
          title: ex.title,
          topic: topic.title,
          difficulty: topic.difficulty,
          estimatedMinutes: ex.estimatedMinutes,
        }))
    )
    .slice(0, 4);

  const firstName = profile.name && profile.name !== 'Student' ? profile.name.split(' ')[0] : '';
  const welcomeTitle = firstName ? `Welcome back, ${firstName}` : 'Welcome to your workspace';
  const isInitialLoading = Boolean(loading.progress && !progress);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Workspace Overview"
        title={welcomeTitle}
        description="Track real coding runs, step-by-step execution traces, prediction accuracy, and personalized practice progress."
        action={
          <div className="flex flex-wrap gap-2.5">
            <Link to="/predict">
              <Button variant="outline">
                <Target className="h-4 w-4 text-[#635BDB]" />
                Predict Output
              </Button>
            </Link>
            <Link to="/playground">
              <Button>
                <Play className="h-4 w-4" />
                Open Playground
              </Button>
            </Link>
          </div>
        }
      />

      {(errors.progress || errors.sessions) && (
        <ApiErrorBanner
          message={errors.progress || errors.sessions || 'Failed to load dashboard data.'}
          onRetry={reloadDashboard}
        />
      )}

      {isInitialLoading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Coding Sessions"
            value={totalSessions}
            note={
              totalSessions === 0
                ? 'No sessions logged yet'
                : `${profile.preferredLanguage} & sandboxed runs recorded`
            }
            icon={<Code2 className="h-5 w-5" />}
            tone="primary"
          />
          <StatCard
            label="Exercises Completed"
            value={completedExercises}
            note={
              completedExercises === 0
                ? 'No exercises completed yet'
                : 'Completed in your Learning Path'
            }
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="success"
          />
          <StatCard
            label="Prediction Accuracy"
            value={`${predictionAccuracy}%`}
            note={
              totalPredictions === 0
                ? 'No predictions submitted yet'
                : `${correctPredictions} of ${totalPredictions} predictions matched`
            }
            icon={<Target className="h-5 w-5" />}
            tone="secondary"
          />
          <StatCard
            label="Learning Streak"
            value={`${streakDays} ${streakDays === 1 ? 'day' : 'days'}`}
            note={
              streakDays === 0
                ? 'Run code or submit a prediction today'
                : 'Consecutive active UTC days'
            }
            icon={<Flame className="h-5 w-5" />}
            tone="slate"
          />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Weekly Coding Activity"
          subtitle="Daily code executions and prediction submissions over the last 7 days"
        >
          {loading.progress && !progress ? (
            <LoadingSkeleton rows={3} />
          ) : weeklyActivity.length > 0 ? (
            <ActivityChart data={weeklyActivity} />
          ) : (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No activity yet"
              description="Execute code in the Playground or submit a prediction to chart your daily sessions."
              action={
                <Link to="/playground">
                  <Button size="sm">Open Playground</Button>
                </Link>
              }
            />
          )}
        </ChartCard>

        <ChartCard
          title="Prediction Accuracy Trend"
          subtitle="Daily share of output predictions matching actual execution"
        >
          {loading.progress && !progress ? (
            <LoadingSkeleton rows={3} />
          ) : accuracyTrendData.length > 0 ? (
            <AccuracyChart data={accuracyTrendData} />
          ) : (
            <EmptyState
              icon={<Target className="h-5 w-5" />}
              title="No prediction history yet"
              description="Commit your prediction before running code to track how accurately you trace execution."
              action={
                <Link to="/predict">
                  <Button size="sm" variant="outline">
                    Try Predict Output
                  </Button>
                </Link>
              }
            />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#ECFDF5] text-[#16A37A]">
                <Award className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#172033]">Strong Concepts</h2>
                <p className="text-xs text-[#64748B]">
                  Topics with &ge;75% verified prediction accuracy
                </p>
              </div>
            </div>
            <Badge variant="success">{strongConcepts.length}</Badge>
          </div>

          {strongConcepts.length === 0 ? (
            <EmptyState
              icon={<Award className="h-5 w-5" />}
              title="No strong concepts measured yet"
              description="Submit prediction exercises across concepts to identify your strongest topics."
            />
          ) : (
            <div className="space-y-3">
              {strongConcepts.map((item) => (
                <div
                  key={item.concept}
                  className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[#172033]">
                    <span>{item.concept}</span>
                    <span className="text-[#16A37A]">
                      {item.accuracy}% ({item.attempts} attempts)
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E5E7EB]">
                    <div
                      className="h-full rounded-full bg-[#16A37A]"
                      style={{ width: `${item.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                <AlertCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#172033]">Concepts Needing Improvement</h2>
                <p className="text-xs text-[#64748B]">
                  Derived from missed predictions and open misconception signals
                </p>
              </div>
            </div>
            <Link to="/misconceptions" className="text-xs font-semibold text-[#635BDB] hover:underline">
              Review all
            </Link>
          </div>

          {improvementConcepts.length === 0 ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5" />}
              title="No concept gaps flagged yet"
              description="Missed predictions or active misconception signals will highlight focused practice here."
            />
          ) : (
            <div className="space-y-3">
              {improvementConcepts.map((item) => (
                <div
                  key={item.concept}
                  className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#172033]">{item.concept}</span>
                    {item.accuracy > 0 && <Badge variant="warning">{item.accuracy}% accuracy</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">{item.reason}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Recent Coding Sessions</h2>
              <p className="text-xs text-[#64748B]">Jump directly into stored execution traces</p>
            </div>
            <Link to="/history" className="text-xs font-semibold text-[#635BDB] hover:underline">
              Full history
            </Link>
          </div>

          {loading.sessions && sessions.length === 0 ? (
            <LoadingSkeleton rows={3} />
          ) : sessions.length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="No coding sessions yet"
              description="Execute a snippet in the Playground to save your first coding session and trace."
              action={
                <Link to="/playground">
                  <Button size="sm">Launch Playground</Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {sessions.slice(0, 4).map((item) => {
                const traceId =
                  (item.metadata && typeof item.metadata.traceId === 'string'
                    ? item.metadata.traceId
                    : undefined) || item.traceId;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#172033]">{item.title}</span>
                        <Badge variant="default">{item.kind}</Badge>
                        <Badge variant={item.executionStatus === 'Completed' ? 'success' : 'warning'}>
                          {item.executionStatus}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {item.language} · {formatRelativeDate(item.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.predictionResult && item.predictionResult !== 'Not Predicted' && (
                        <Badge variant={item.predictionResult === 'Correct' ? 'success' : 'warning'}>
                          {item.predictionResult}
                        </Badge>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPlaygroundDraft(item.code, item.title)}
                      >
                        Load Code
                      </Button>
                      {traceId ? (
                        <Link to={`/visualizer/${traceId}`}>
                          <Button size="sm" variant="secondary">
                            Visualize
                          </Button>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Recommended Next Exercises</h2>
              <p className="text-xs text-[#64748B]">Incomplete modules from your Learning Path</p>
            </div>
            <Sparkles className="h-4 w-4 text-[#635BDB]" />
          </div>

          {loading.learningTopics && learningTopics.length === 0 ? (
            <LoadingSkeleton rows={3} />
          ) : recommendedExercises.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title={
                learningTopics.length === 0
                  ? 'No learning progress yet'
                  : 'All curriculum exercises completed'
              }
              description={
                learningTopics.length === 0
                  ? 'Explore your Learning Path topics once your curriculum catalog loads.'
                  : 'Every current Learning Path exercise is marked complete.'
              }
              action={
                <Link to="/learning-path">
                  <Button size="sm" variant="outline">
                    View Learning Path
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {recommendedExercises.map((rec) => (
                <Link
                  key={rec.id}
                  to="/learning-path"
                  className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3 transition-colors hover:border-[#635BDB]/40 hover:bg-[#EEF0FF]/40"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#172033]">{rec.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {rec.topic} · {rec.difficulty} · {rec.estimatedMinutes} min
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#635BDB]" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
