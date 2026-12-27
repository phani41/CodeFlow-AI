import { useEffect, useState } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { Check, ExternalLink, Loader2, Save } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ApiErrorBanner } from '../../components/ui/ApiErrorBanner';
import { ONBOARDING_GOALS, ONBOARDING_TOPICS } from '../../data/starterTemplates';
import { useAppStore } from '../../store/useAppStore';
import type { ExperienceLevel, LanguageOption } from '../../types/domain';
import { formatRelativeDate } from '../../utils/format';
import { cn } from '../../utils/cn';

const AVATAR_OPTIONS = ['CF', 'JS', 'PY', 'TS', 'DEV'];

export function ProfilePage() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const profile = useAppStore((s) => s.profile);
  const loadingProfile = useAppStore((s) => Boolean(s.loading.profile));
  const profileError = useAppStore((s) => s.errors.profile);
  const hydrateCoreWorkspace = useAppStore((s) => s.hydrateCoreWorkspace);
  const saveProfile = useAppStore((s) => s.saveProfile);
  const notify = useAppStore((s) => s.notify);

  const [name, setName] = useState(user?.fullName || profile.name);
  const [bio, setBio] = useState(profile.bio);
  const [avatarInitials, setAvatarInitials] = useState(profile.avatarInitials);
  const [experience, setExperience] = useState<ExperienceLevel>(profile.experience);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageOption>(
    profile.preferredLanguage
  );
  const [learningGoals, setLearningGoals] = useState<string[]>(profile.learningGoals);
  const [topicsOfInterest, setTopicsOfInterest] = useState<string[]>(profile.topicsOfInterest);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(profile.id ? profile.name : user?.fullName || profile.name);
    setBio(profile.bio);
    setAvatarInitials(profile.avatarInitials);
    setExperience(profile.experience);
    setPreferredLanguage(profile.preferredLanguage);
    setLearningGoals(profile.learningGoals);
    setTopicsOfInterest(profile.topicsOfInterest);
  }, [profile, user?.fullName]);

  const displayEmail = user?.primaryEmailAddress?.emailAddress || profile.email;
  const displayUsername = user?.username;
  const displayPhone = user?.primaryPhoneNumber?.phoneNumber;
  const joinedIso = user?.createdAt?.toISOString() || profile.joinedAt;

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfile({
        name: name.trim() || 'Student',
        bio,
        avatarInitials,
        experience,
        preferredLanguage,
        learningGoals,
        topicsOfInterest,
      });
      notify('Profile changes saved to Supabase.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Student Identity"
        title="Profile"
        description="View your Clerk account identity and persist your CodeFlow AI learning preferences."
        action={
          <Button variant="outline" onClick={() => openUserProfile()}>
            <ExternalLink className="h-4 w-4" /> Manage Clerk Account
          </Button>
        }
      />

      {profileError && (
        <ApiErrorBanner message={profileError} onRetry={() => void hydrateCoreWorkspace()} />
      )}

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 shadow-card lg:col-span-4">
          <div className="flex flex-col items-center text-center">
            {user?.imageUrl ? (
              <img
                src={user.imageUrl}
                alt={name || 'Student avatar'}
                className="h-20 w-20 rounded-2xl border border-[#E5E7EB] object-cover shadow-sm"
              />
            ) : (
              <div className="grid h-20 w-20 place-items-center rounded-2xl bg-[#635BDB] text-2xl font-bold text-white shadow-sm">
                {avatarInitials}
              </div>
            )}
            <h2 className="mt-4 text-lg font-bold text-[#172033]">{name || 'Student'}</h2>
            <p className="text-xs text-[#64748B]">{displayEmail || 'No email synced yet'}</p>
            {displayUsername && (
              <p className="mt-0.5 font-mono text-[11px] text-[#635BDB]">@{displayUsername}</p>
            )}
            {displayPhone && <p className="mt-0.5 text-[11px] text-[#64748B]">{displayPhone}</p>}
            <div className="mt-3 flex gap-2">
              <Badge variant="primary">{experience}</Badge>
              <Badge variant="secondary">{preferredLanguage}</Badge>
            </div>
            {joinedIso && (
              <p className="mt-4 text-[11px] text-[#64748B]">
                Joined {formatRelativeDate(joinedIso)}
              </p>
            )}
          </div>

          <div className="mt-6 border-t border-[#E5E7EB] pt-4">
            <p className="text-xs font-semibold text-[#172033]">Fallback Initials Badge</p>
            <div className="mt-2.5 flex justify-center gap-2">
              {AVATAR_OPTIONS.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setAvatarInitials(code)}
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-[10px] border text-xs font-bold transition-colors',
                    avatarInitials === code
                      ? 'border-[#635BDB] bg-[#635BDB] text-white'
                      : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#172033] hover:border-[#635BDB]/40'
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-5 rounded-[12px] border border-[#E5E7EB] bg-white p-6 shadow-card lg:col-span-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-[#172033]">
                Display name
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                disabled={loadingProfile}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm outline-none focus:border-[#635BDB]"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-[#172033]">
                Verified Clerk email
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={displayEmail}
                className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] px-3 text-sm text-[#64748B]"
              />
            </div>

            <div>
              <label htmlFor="prof-exp" className="block text-xs font-semibold text-[#172033]">
                Programming experience
              </label>
              <select
                id="prof-exp"
                value={experience}
                onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
                className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#635BDB]"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-lang" className="block text-xs font-semibold text-[#172033]">
                Preferred language
              </label>
              <select
                id="prof-lang"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as LanguageOption)}
                className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm outline-none focus:border-[#635BDB]"
              >
                <option value="JavaScript">JavaScript</option>
                <option value="Python">Python</option>
                <option value="TypeScript">TypeScript</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-semibold text-[#172033]">
              Learning Bio
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what programming concepts you are currently focused on."
              className="mt-1.5 w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm outline-none focus:border-[#635BDB]"
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#172033]">Learning Goals</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ONBOARDING_GOALS.map((goal) => {
                const selected = learningGoals.includes(goal);
                return (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => toggleItem(learningGoals, goal, setLearningGoals)}
                    className={cn(
                      'flex items-center justify-between rounded-[10px] border px-3 py-2 text-left text-xs font-medium',
                      selected
                        ? 'border-[#635BDB] bg-[#EEF0FF] text-[#172033]'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
                    )}
                  >
                    <span>{goal}</span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#635BDB]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[#172033]">Topics of Interest</p>
            <div className="flex flex-wrap gap-2">
              {ONBOARDING_TOPICS.map((topic) => {
                const selected = topicsOfInterest.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleItem(topicsOfInterest, topic, setTopicsOfInterest)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-semibold',
                      selected
                        ? 'border-[#635BDB] bg-[#635BDB] text-white'
                        : 'border-[#E5E7EB] bg-[#F8FAFC] text-[#64748B]'
                    )}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E5E7EB] pt-4">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : 'Save Profile Changes'}
            </Button>
          </div>
        </section>
      </form>
    </div>
  );
}
