import { Activity, AlertTriangle, BarChart3, CheckCircle2, Code2, Target } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { ChartCard } from '../../components/charts/ChartCard';
import { ActivityChart } from '../../components/charts/ActivityChart';
import { TopicMasteryChart } from '../../components/charts/TopicMasteryChart';
import { MistakeTrendChart } from '../../components/charts/MistakeTrendChart';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { useAppStore } from '../../store/useAppStore';

export function AnalyticsPage() {
  const progress = useAppStore((s) => s.progress);
  const loadingProgress = useAppStore((s) => Boolean(s.loading.progress));
  const progressError = useAppStore((s) => s.errors.progress);
  const fetchProgress = useAppStore((s) => s.fetchProgress);

  const totalSessions = progress?.totalSessions ?? 0;
  const totalPredictions = progress?.totalPredictions ?? 0;
  const completedExercises = progress?.completedExercises ?? 0;
  const accuracy = progress?.predictionAccuracy ?? 0;
  const activeMisconceptions = progress?.activeMisconceptions ?? 0;

  const weeklyChartData = progress?.weeklyActivity ?? [];
  const monthlyChartData = (progress?.monthlyActivity ?? []).map((item) => ({
    label: item.period,
    sessions: item.sessions,
    predictions: item.predictions,
  }));
  const topicMasteryData = (progress?.topicMastery ?? []).map((item) => ({
    topic: item.topic,
    mastery: item.mastery,
  }));
  const mistakeTrendData = (progress?.mistakeTrend ?? []).map((item) => ({
    week: item.week,
    mistakes: item.incorrectPredictions + item.activeSignals,
  }));

  const hasAnyProgress =
    totalSessions > 0 || totalPredictions > 0 || completedExercises > 0 || activeMisconceptions > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning Metrics"
        title="Progress Analytics"
        description="Track real coding activity, topic mastery, prediction accuracy, and mistake trends computed from your Supabase records."
      />

      {progressError && (
        <ApiErrorBanner message={progressError} onRetry={() => void fetchProgress()} />
      )}

      {loadingProgress && !progress ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Problems Predicted"
            value={totalPredictions}
            note={
              totalPredictions === 0
                ? 'No predictions evaluated yet'
                : `${progress?.correctPredictions ?? 0} predictions matched actual output`
            }
            icon={<CheckCircle2 className="h-5 w-5" />}
            tone="success"
          />
          <StatCard
            label="Coding Sessions"
            value={totalSessions}
            note={totalSessions === 0 ? 'No sessions logged yet' : 'Recorded Playground & trace runs'}
            icon={<Code2 className="h-5 w-5" />}
            tone="primary"
          />
          <StatCard
            label="Prediction Accuracy"
            value={`${accuracy}%`}
            note={
              totalPredictions === 0
                ? 'Submit predictions to calculate accuracy'
                : 'Cumulative prediction match rate'
            }
            icon={<Target className="h-5 w-5" />}
            tone="secondary"
          />
          <StatCard
            label="Open Misconceptions"
            value={activeMisconceptions}
            note={
              activeMisconceptions === 0
                ? 'No active misconception signals'
                : 'Flagged patterns awaiting review'
            }
            icon={<AlertTriangle className="h-5 w-5" />}
            tone="slate"
          />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Weekly Coding Activity"
          subtitle="Sessions recorded per day over the past 7 UTC days"
        >
          {loadingProgress && !progress ? (
            <LoadingSkeleton rows={3} />
          ) : weeklyChartData.length > 0 ? (
            <ActivityChart data={weeklyChartData} />
          ) : (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No activity yet"
              description="Run code or submit predictions to view your 7-day coding cadence."
            />
          )}
        </ChartCard>

        <ChartCard
          title="Monthly Activity Trajectory"
          subtitle="Weekly session volume across the last 4 weeks"
        >
          {loadingProgress && !progress ? (
            <LoadingSkeleton rows={3} />
          ) : monthlyChartData.length > 0 ? (
            <ActivityChart data={monthlyChartData} />
          ) : (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="No monthly history yet"
              description="Your 4-week activity rollup appears automatically after your first coding run."
            />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Topic Mastery Breakdown"
          subtitle="Completion percentage across curriculum topics"
        >
          {loadingProgress && !progress ? (
            <LoadingSkeleton rows={3} />
          ) : topicMasteryData.length > 0 ? (
            <TopicMasteryChart data={topicMasteryData} />
          ) : (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="No learning progress yet"
              description="Complete exercises in your Learning Path or submit predictions to build topic mastery."
            />
          )}
        </ChartCard>

        <ChartCard
          title="Mistake & Signal Trend"
          subtitle="Incorrect predictions and active misconception signals across the last 4 weeks"
        >
          {loadingProgress && !progress ? (
            <LoadingSkeleton rows={3} />
          ) : mistakeTrendData.length > 0 ? (
            <MistakeTrendChart data={mistakeTrendData} />
          ) : (
            <EmptyState
              icon={<AlertTriangle className="h-5 w-5" />}
              title="No mistake history yet"
              description="Prediction misses and misconception signals are tracked over time once you start practicing."
            />
          )}
        </ChartCard>
      </div>

      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#172033]">Learning Progress Summary</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              {hasAnyProgress
                ? `You have logged ${totalSessions} coding session(s), completed ${completedExercises} Learning Path exercise(s), evaluated ${totalPredictions} prediction(s) at ${accuracy}% accuracy, and have ${activeMisconceptions} active misconception item(s) under review.`
                : 'No learning progress recorded yet. Run your first snippet in the Playground, test a prediction, or mark off a Learning Path module to see your live summary here.'}
            </p>
          </div>
          <div className="flex gap-3 text-center">
            <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2">
              <p className="text-[11px] text-[#64748B]">Exercises Done</p>
              <p className="text-base font-bold text-[#16A37A]">{completedExercises}</p>
            </div>
            <div className="rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2">
              <p className="text-[11px] text-[#64748B]">AI Requests</p>
              <p className="text-base font-bold text-[#635BDB]">
                {progress?.totalAiInteractions ?? 0}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
