import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { ONBOARDING_GOALS, ONBOARDING_TOPICS } from '../../data/mockAuth';
import { useAppStore } from '../../store/useAppStore';
import type { ExperienceLevel, LanguageOption } from '../../types/domain';
import { cn } from '../../utils/cn';

export function OnboardingPage() {
  const navigate = useNavigate();
  const profile = useAppStore((s) => s.profile);
  const login = useAppStore((s) => s.login);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const notify = useAppStore((s) => s.notify);

  const [step, setStep] = useState(1);
  const [name, setName] = useState(profile.name);
  const [experience, setExperience] = useState<ExperienceLevel>(profile.experience);
  const [language, setLanguage] = useState<LanguageOption>(profile.preferredLanguage);
  const [goals, setGoals] = useState<string[]>(profile.learningGoals);
  const [topics, setTopics] = useState<string[]>(profile.topicsOfInterest);

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const finishOnboarding = () => {
    const cleanName = name.trim() || 'Arjun Verma';
    login({
      name: cleanName,
      experience,
      preferredLanguage: language,
      learningGoals: goals.length ? goals : [ONBOARDING_GOALS[0]],
      topicsOfInterest: topics.length ? topics : ['Loops', 'Functions'],
      onboardingComplete: true,
    });
    updateProfile({
      name: cleanName,
      experience,
      preferredLanguage: language,
      learningGoals: goals.length ? goals : [ONBOARDING_GOALS[0]],
      topicsOfInterest: topics.length ? topics : ['Loops', 'Functions'],
      onboardingComplete: true,
    });
    notify('Workspace personalized for your learning goals!');
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8 sm:px-6">
      <div className="mx-auto flex max-w-2xl items-center justify-between">
        <Link to="/">
          <BrandLogo />
        </Link>
        <span className="rounded-full bg-[#EEF0FF] px-3 py-1 text-xs font-semibold text-[#635BDB]">
          Step {step} of 3
        </span>
      </div>

      <div className="mx-auto mt-8 max-w-2xl rounded-[14px] border border-[#E5E7EB] bg-white p-6 shadow-card sm:p-8">
        {/* Progress bar */}
        <div className="mb-6 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                n <= step ? 'bg-[#635BDB]' : 'bg-[#E5E7EB]'
              )}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#635BDB]">
                <Sparkles className="h-3.5 w-3.5" /> Personalize Your Profile
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#172033]">
                Tell us your name & coding background
              </h1>
              <p className="mt-1 text-sm text-[#64748B]">
                CodeFlow AI tailors trace explanations and exercise difficulty to your comfort level.
              </p>
            </div>

            <div>
              <label htmlFor="ob-name" className="block text-xs font-semibold text-[#172033]">
                Student name
              </label>
              <input
                id="ob-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Arjun Verma"
                className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm outline-none focus:border-[#635BDB]"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#172033]">Programming experience</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['Beginner', 'Intermediate', 'Advanced'] as ExperienceLevel[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setExperience(level)}
                    className={cn(
                      'rounded-[12px] border p-4 text-left transition-all',
                      experience === level
                        ? 'border-[#635BDB] bg-[#EEF0FF] ring-2 ring-[#635BDB]/20'
                        : 'border-[#E5E7EB] bg-white hover:bg-[#F8FAFC]'
                    )}
                  >
                    <p className="text-sm font-bold text-[#172033]">{level}</p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {level === 'Beginner'
                        ? 'Learning syntax & core flow'
                        : level === 'Intermediate'
                        ? 'Building loops & functions'
                        : 'Refining recursion & edge cases'}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[#635BDB]">
                Language & Objectives
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#172033]">
                Choose your language & learning goals
              </h1>
              <p className="mt-1 text-sm text-[#64748B]">
                JavaScript is active in the Playground; Python and TypeScript are prepared as language options.
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#172033]">
                Preferred programming language
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['JavaScript', 'Python', 'TypeScript'] as LanguageOption[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={cn(
                      'rounded-[12px] border px-4 py-3 text-left text-sm font-semibold transition-all',
                      language === lang
                        ? 'border-[#635BDB] bg-[#EEF0FF] text-[#635BDB]'
                        : 'border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F8FAFC]'
                    )}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-[#172033]">Learning goals</p>
              <div className="space-y-2">
                {ONBOARDING_GOALS.map((goal) => {
                  const selected = goals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => toggleItem(goals, goal, setGoals)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left text-xs font-medium transition-colors',
                        selected
                          ? 'border-[#635BDB] bg-[#EEF0FF] text-[#172033]'
                          : 'border-[#E5E7EB] bg-white text-[#64748B] hover:bg-[#F8FAFC]'
                      )}
                    >
                      <span>{goal}</span>
                      {selected && <Check className="h-4 w-4 text-[#635BDB]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-[#635BDB]">
                Topics of Interest
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#172033]">
                Select the concepts you want to focus on
              </h1>
              <p className="mt-1 text-sm text-[#64748B]">
                Your selections highlight recommended tracks on the Dashboard and Learning Path.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {ONBOARDING_TOPICS.map((topic) => {
                const selected = topics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleItem(topics, topic, setTopics)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors',
                      selected
                        ? 'border-[#635BDB] bg-[#635BDB] text-white'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#172033] hover:border-[#635BDB]/40'
                    )}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                    {topic}
                  </button>
                );
              })}
            </div>

            <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
              <p className="font-semibold text-[#172033]">Setup Summary</p>
              <p className="mt-1">
                Student: <strong className="text-[#172033]">{name || 'Arjun Verma'}</strong> ·{' '}
                {experience} · {language} · {goals.length} goal(s) · {topics.length} topic(s)
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-[#E5E7EB] pt-5">
          {step > 1 ? (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft className="h-4 w-4" /> Previous
            </Button>
          ) : (
            <Link to="/login" className="text-xs font-semibold text-[#64748B] hover:text-[#172033]">
              Back to Login
            </Link>
          )}

          {step < 3 ? (
            <Button onClick={() => setStep((s) => s + 1)}>
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={finishOnboarding}>
              Enter Workspace <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
