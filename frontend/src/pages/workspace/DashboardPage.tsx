import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Flame,
  Lightbulb,
  Play,
  Target,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { ChartCard } from '../../components/charts/ChartCard';
import { ActivityChart } from '../../components/charts/ActivityChart';
import { AccuracyChart } from '../../components/charts/AccuracyChart';
import {
  DASHBOARD_ACCURACY_TREND,
  DASHBOARD_RECOMMENDATIONS,
  DASHBOARD_WEEKLY_ACTIVITY,
  IMPROVEMENT_CONCEPTS,
  STRONG_CONCEPTS,
} from '../../data/mockDashboard';
import { useAppStore } from '../../store/useAppStore';
import { formatRelativeDate } from '../../utils/format';

export function DashboardPage() {
  const profile = useAppStore((s) => s.profile);
  const sessions = useAppStore((s) => s.sessions);
  const predictions = useAppStore((s) => s.predictions);
  const learningTopics = useAppStore((s) => s.learningTopics);

  const completedProblems = learningTopics.reduce(
    (sum, t) => sum + t.exercises.filter((e) => e.completed).length,
    0
  );
  const correctPredictions = predictions.filter((p) => p.correct).length;
  const accuracy = predictions.length
    ? Math.round((correctPredictions / predictions.length) * 100)
    : 84;
  const firstName = profile.name.split(' ')[0] || 'Student';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Overview"
        title={`Welcome back, ${firstName}.`}
        description="Track your execution mastery, review prediction accuracy, and pick up your next focused exercise."
        action={
          <>
            <Link
              to="/predict"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-4 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
            >
              <Target className="h-4 w-4 text-[#635BDB]" />
              Predict Output
            </Link>
            <Link
              to="/playground"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#635BDB] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#5249C9]"
            >
              <Play className="h-4 w-4" />
              Open Code Playground
            </Link>
          </>
        }
      />

      {/* KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Coding Sessions"
          value={23 + sessions.length}
          note="Across playground, simulator & traces"
          trend="+18% this week"
          icon={<Code2 className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Problems Completed"
          value={completedProblems}
          note="Verified exercises on your Learning Path"
          trend="+3 solved"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Prediction Accuracy"
          value={`${accuracy}%`}
          note={`${correctPredictions}/${predictions.length} recorded predictions matched`}
          trend="Trending up"
          icon={<Target className="h-5 w-5" />}
          tone="secondary"
        />
        <StatCard
          label="Learning Streak"
          value="7 days"
          note="Consistent daily trace & quiz practice"
          trend="Active"
          icon={<Flame className="h-5 w-5" />}
          tone="primary"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartCard
            title="Weekly Coding Activity"
            subtitle="Sessions completed across the past 7 days"
            action={<Badge variant="primary">28 sessions</Badge>}
          >
            <ActivityChart data={DASHBOARD_WEEKLY_ACTIVITY} />
          </ChartCard>
        </div>

        <div className="lg:col-span-5">
          <ChartCard
            title="Prediction Accuracy Trend"
            subtitle="6-week progression from predict-first exercises"
            action={<Badge variant="success">+26% gain</Badge>}
          >
            <AccuracyChart data={DASHBOARD_ACCURACY_TREND} />
          </ChartCard>
        </div>
      </div>

      {/* Strong vs Needs Improvement */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Strong Concepts</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Topics where your predictions consistently match execution
              </p>
            </div>
            <Badge variant="success">High Mastery</Badge>
          </div>
          <div className="space-y-3">
            {STRONG_CONCEPTS.map((item) => (
              <div
                key={item.concept}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172033]">{item.concept}</p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {item.note} · {item.attempts} attempts
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#16A37A]">
                  {item.accuracy}%
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Concepts Needing Improvement</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Signals from recent prediction misses and replay logs
              </p>
            </div>
            <Link
              to="/misconceptions"
              className="text-xs font-semibold text-[#635BDB] hover:underline"
            >
              Inspect signals
            </Link>
          </div>
          <div className="space-y-3">
            {IMPROVEMENT_CONCEPTS.map((item) => (
              <div
                key={item.concept}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#172033]">{item.concept}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {item.note} · {item.attempts} attempts
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
                  {item.accuracy}%
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Sessions & Recommended Exercises */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Recent Coding Sessions</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Jump back into a trace replay or saved session
              </p>
            </div>
            <Link to="/history" className="text-xs font-semibold text-[#635BDB] hover:underline">
              View all
            </Link>
          </div>

          <div className="divide-y divide-[#E5E7EB]">
            {sessions.slice(0, 4).map((session) => (
              <Link
                key={session.id}
                to={session.traceId ? `/visualizer/${session.traceId}` : '/history'}
                className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-[#F8FAFC]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
                    <Activity className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172033]">
                      {session.title}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {session.kind} · {session.language} · {formatRelativeDate(session.date)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    variant={
                      session.executionStatus === 'Runtime Error' ? 'danger' : 'success'
                    }
                  >
                    {session.executionStatus}
                  </Badge>
                  <ArrowRight className="h-4 w-4 text-[#64748B]" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Recommended Exercises</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Curated next actions for your learning path
              </p>
            </div>
            <Link
              to="/learning-path"
              className="text-xs font-semibold text-[#635BDB] hover:underline"
            >
              Roadmap
            </Link>
          </div>

          <div className="space-y-3">
            {DASHBOARD_RECOMMENDATIONS.map((rec) => (
              <Link
                key={rec.id}
                to={rec.route}
                className="flex items-start gap-3 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#635BDB]/40 hover:bg-[#EEF0FF]/40"
              >
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#EEF0FF] text-[#635BDB]">
                  <Lightbulb className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#172033]">{rec.title}</p>
                    <span className="shrink-0 text-[11px] font-medium text-[#64748B]">
                      {rec.duration}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#64748B]">{rec.reason}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
