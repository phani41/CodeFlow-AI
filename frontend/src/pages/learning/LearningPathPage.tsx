import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Code2,
  Compass,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

export function LearningPathPage() {
  const topics = useAppStore((s) => s.learningTopics);
  const toggleExercise = useAppStore((s) => s.toggleExerciseCompletion);
  const notify = useAppStore((s) => s.notify);

  const [difficultyFilter, setDifficultyFilter] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');

  const totalExercises = topics.reduce((sum, t) => sum + t.exercises.length, 0);
  const completedExercises = topics.reduce(
    (sum, t) => sum + t.exercises.filter((e) => e.completed).length,
    0
  );
  const overallProgress = totalExercises
    ? Math.round((completedExercises / totalExercises) * 100)
    : 0;

  const recommended =
    topics.find((t) => t.recommendedNext && t.status !== 'Completed') ||
    topics.find((t) => t.status !== 'Completed') ||
    topics[0];

  const visibleTopics = topics.filter(
    (t) => difficultyFilter === 'All' || t.difficulty === difficultyFilter
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personalized Roadmap"
        title="Learning Path"
        description="Progress through all nine foundational topics, complete targeted exercises, and follow AI-recommended next steps."
      />

      {/* Top Overview + Recommended Next Topic */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Overall Mastery Progress</h2>
              <p className="text-xs text-[#64748B]">
                {completedExercises} of {totalExercises} exercises completed
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between">
            <span className="text-3xl font-extrabold text-[#172033]">{overallProgress}%</span>
            <Badge variant="success">
              {topics.filter((t) => t.status === 'Completed').length} / {topics.length} topics done
            </Badge>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E5E7EB]">
            <div
              className="h-full rounded-full bg-[#635BDB] transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[12px] border border-[#635BDB]/25 bg-[#EEF0FF]/60 p-5 shadow-card lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#635BDB]">
                <Sparkles className="h-3.5 w-3.5" /> Recommended Next Topic
              </span>
              <Badge variant="primary">{recommended.difficulty}</Badge>
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#172033]">{recommended.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              {recommended.description}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#172033]">
              Current Progress: {recommended.progress}%
            </span>
            <div className="flex gap-2">
              <Link
                to="/playground"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[#635BDB] px-3.5 text-xs font-semibold text-white hover:bg-[#5249C9]"
              >
                <Code2 className="h-3.5 w-3.5" /> Practice in Playground
              </Link>
              <Link
                to="/resources"
                className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#172033] hover:bg-[#F8FAFC]"
              >
                Study Notes <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Difficulty Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setDifficultyFilter(level)}
              className={cn(
                'rounded-[10px] border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                difficultyFilter === level
                  ? 'border-[#635BDB] bg-[#635BDB] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#172033]'
              )}
            >
              {level}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
          <Compass className="h-3.5 w-3.5 text-[#635BDB]" />
          Click any exercise to toggle completion
        </span>
      </div>

      {/* 9 Topic Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleTopics.map((topic, index) => (
          <article
            key={topic.id}
            className="flex flex-col justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#64748B]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge variant="default">{topic.difficulty}</Badge>
                  <Badge
                    variant={
                      topic.status === 'Completed'
                        ? 'success'
                        : topic.status === 'In Progress'
                        ? 'primary'
                        : 'secondary'
                    }
                  >
                    {topic.status}
                  </Badge>
                </div>
              </div>

              <h3 className="mt-3 text-base font-bold text-[#172033]">{topic.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{topic.description}</p>

              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[11px] font-semibold">
                  <span className="text-[#64748B]">Topic Progress</span>
                  <span className="text-[#172033]">{topic.progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      topic.progress === 100 ? 'bg-[#16A37A]' : 'bg-[#635BDB]'
                    )}
                    style={{ width: `${topic.progress}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-[#E5E7EB] pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  Practice Exercises
                </p>
                {topic.exercises.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      toggleExercise(topic.id, ex.id);
                      notify(
                        ex.completed
                          ? `Marked "${ex.title}" incomplete.`
                          : `Completed "${ex.title}"!`
                      );
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2 text-left text-xs transition-colors hover:border-[#635BDB]/35 hover:bg-white"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {ex.completed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A37A]" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                      )}
                      <span
                        className={cn(
                          'truncate font-medium',
                          ex.completed ? 'text-[#64748B] line-through' : 'text-[#172033]'
                        )}
                      >
                        {ex.title}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-[#64748B]">
                      {ex.estimatedMinutes}m
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
