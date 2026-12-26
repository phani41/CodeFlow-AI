import { useState } from 'react';
import { BarChart3, CheckCircle2, Sparkles, Target, TrendingDown } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { ChartCard } from '../../components/charts/ChartCard';
import { ActivityChart } from '../../components/charts/ActivityChart';
import { TopicMasteryChart } from '../../components/charts/TopicMasteryChart';
import { MistakeTrendChart } from '../../components/charts/MistakeTrendChart';
import { AccuracyChart } from '../../components/charts/AccuracyChart';
import {
  ANALYTICS_MISTAKE_TREND,
  ANALYTICS_MONTHLY,
  ANALYTICS_TOPIC_MASTERY,
  ANALYTICS_WEEKLY,
} from '../../data/mockAnalytics';
import { useAppStore } from '../../store/useAppStore';

export function AnalyticsPage() {
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly'>('weekly');
  const predictions = useAppStore((s) => s.predictions);
  const learningTopics = useAppStore((s) => s.learningTopics);

  const completedExercises = learningTopics.reduce(
    (sum, t) => sum + t.exercises.filter((e) => e.completed).length,
    0
  );
  const accuracy = predictions.length
    ? Math.round((predictions.filter((p) => p.correct).length / predictions.length) * 100)
    : 84;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learning Evidence & Trends"
        title="Progress Analytics"
        description="Analyze weekly and monthly practice volume, prediction accuracy, topic mastery, and declining repeated mistake trends."
        action={
          <div className="inline-flex rounded-[10px] border border-[#E5E7EB] bg-white p-1">
            {(['weekly', 'monthly'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setTimeframe(period)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  timeframe === period
                    ? 'bg-[#635BDB] text-white'
                    : 'text-[#64748B] hover:text-[#172033]'
                }`}
              >
                {period}
              </button>
            ))}
          </div>
        }
      />

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Monthly Coding Sessions"
          value={84}
          note="28 sessions in the current week"
          trend="+21% MoM"
          icon={<BarChart3 className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Problems Completed"
          value={completedExercises}
          note="Across 9 foundational curriculum topics"
          trend="Steady pace"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Prediction Accuracy"
          value={`${accuracy}%`}
          note="Up from 58% in Week 1"
          trend="+26% lift"
          icon={<Target className="h-5 w-5" />}
          tone="secondary"
        />
        <StatCard
          label="Mistake Reduction"
          value="-73%"
          note="Weekly repeated mistakes fell from 11 to 3"
          trend="Improving"
          icon={<TrendingDown className="h-5 w-5" />}
          tone="success"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title={timeframe === 'weekly' ? 'Weekly Activity' : 'Monthly Activity'}
          subtitle={
            timeframe === 'weekly'
              ? 'Coding sessions across Monday through Sunday'
              : '4-week session growth across the current month'
          }
          action={<Badge variant="primary" className="capitalize">{timeframe}</Badge>}
        >
          <ActivityChart
            data={timeframe === 'weekly' ? ANALYTICS_WEEKLY : ANALYTICS_MONTHLY}
          />
        </ChartCard>

        <ChartCard
          title="Prediction Accuracy Progression"
          subtitle="Percentage of predicted outputs matching actual execution"
          action={<Badge variant="success">84% current</Badge>}
        >
          <AccuracyChart data={ANALYTICS_MISTAKE_TREND} />
        </ChartCard>

        <ChartCard
          title="Topic Mastery Breakdown"
          subtitle="Confidence & accuracy score across core JavaScript topics"
          heightClass="h-72"
        >
          <TopicMasteryChart data={ANALYTICS_TOPIC_MASTERY} />
        </ChartCard>

        <ChartCard
          title="Mistake Trends"
          subtitle="Repeated misconception occurrences per week"
          action={<Badge variant="secondary">Downward trend</Badge>}
          heightClass="h-72"
        >
          <MistakeTrendChart data={ANALYTICS_MISTAKE_TREND} />
        </ChartCard>
      </div>

      {/* Improvement Summary */}
      <section className="rounded-[12px] border border-[#635BDB]/25 bg-[#EEF0FF]/60 p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#635BDB]">
          <Sparkles className="h-4 w-4" /> Learning Improvement Summary (Demo Insights)
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#172033]">
          Your prediction accuracy improved by <strong>26 percentage points</strong> over six weeks while weekly repeated mistakes dropped from <strong>11 to 3</strong>. Next high-leverage focus: practicing boundary conditions (<code className="font-mono">&lt;</code> vs <code className="font-mono">&lt;=</code>) in Loops (64% mastery) and recursive stack unwinding (61% mastery).
        </p>
      </section>
    </div>
  );
}
