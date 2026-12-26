import { useState } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { Bell, Download, KeyRound, Monitor, RotateCcw, Shield } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAppStore } from '../../store/useAppStore';

export function SettingsPage() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const settings = useAppStore((s) => s.settings);
  const profile = useAppStore((s) => s.profile);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetDemoState = useAppStore((s) => s.resetDemoState);
  const notify = useAppStore((s) => s.notify);

  const [resetModalOpen, setResetModalOpen] = useState(false);

  const handleExportDemoData = () => {
    const payload = JSON.stringify(
      { profile, settings, exportedAt: new Date().toISOString() },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'codeflow-ai-profile-export.json';
    link.click();
    URL.revokeObjectURL(url);
    notify('Exported learning profile & settings JSON.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace & Account Preferences"
        title="Settings"
        description="Configure code editor theme, execution replay speed, notification alerts, and Clerk security controls."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Theme & Editor Preferences */}
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
              <Monitor className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Theme & Editor Preferences</h2>
              <p className="text-xs text-[#64748B]">
                Light dashboard UI paired with a dark code editor
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3">
              <div>
                <p className="text-xs font-semibold text-[#172033]">Dashboard Theme</p>
                <p className="text-[11px] text-[#64748B]">Light SaaS theme (#F8FAFC) active</p>
              </div>
              <Badge variant="primary">Light</Badge>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#172033]">Code Editor Theme</p>
                <p className="text-[11px] text-[#64748B]">Applies across Playground & Simulators</p>
              </div>
              <select
                aria-label="Code Editor Theme"
                value={settings.editorTheme}
                onChange={(e) => {
                  updateSettings({
                    editorTheme: e.target.value as 'dark' | 'midnight' | 'light',
                  });
                  notify('Editor theme updated.');
                }}
                className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033]"
              >
                <option value="dark">Dark (#111827)</option>
                <option value="midnight">Midnight</option>
                <option value="light">Light</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#172033]">Editor Font Size</p>
                <p className="text-[11px] text-[#64748B]">Monaco font size in pixels</p>
              </div>
              <select
                aria-label="Editor Font Size"
                value={settings.editorFontSize}
                onChange={(e) => {
                  updateSettings({ editorFontSize: Number(e.target.value) });
                  notify('Editor font size saved.');
                }}
                className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033]"
              >
                <option value={12}>12px</option>
                <option value={13}>13px</option>
                <option value={14}>14px (Default)</option>
                <option value={16}>16px</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#172033]">Default Replay Speed</p>
                <p className="text-[11px] text-[#64748B]">Used by Execution Visualizer</p>
              </div>
              <select
                aria-label="Default Replay Speed"
                value={settings.defaultReplaySpeed}
                onChange={(e) => {
                  updateSettings({ defaultReplaySpeed: Number(e.target.value) });
                  notify('Replay speed preference saved.');
                }}
                className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#172033]"
              >
                <option value={1400}>0.5x Slow</option>
                <option value={800}>1x Normal</option>
                <option value={500}>1.5x Fast</option>
              </select>
            </div>
          </div>
        </section>

        {/* Notification Preferences */}
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#EEF0FF] text-[#635BDB]">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#172033]">Notification Preferences</h2>
              <p className="text-xs text-[#64748B]">Control study reminders and insight alerts</p>
            </div>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: 'streakReminders',
                  title: 'Daily Streak Reminders',
                  desc: 'Remind me to complete at least one prediction challenge daily.',
                },
                {
                  key: 'misconceptionAlerts',
                  title: 'Misconception Signal Alerts',
                  desc: 'Notify when repeated boundary or logic gaps are detected.',
                },
                {
                  key: 'weeklyDigest',
                  title: 'Weekly Progress Digest',
                  desc: 'Summary of sessions, accuracy lift, and completed topics.',
                },
                {
                  key: 'newExercises',
                  title: 'New Recommended Exercises',
                  desc: 'Alert when new practice modules unlock on Learning Path.',
                },
              ] as const
            ).map((item) => {
              const checked = settings.notifications[item.key];
              return (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-[10px] border border-[#E5E7EB] bg-[#F8FAFC] p-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#172033]">{item.title}</p>
                    <p className="text-[11px] text-[#64748B]">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      updateSettings({
                        notifications: {
                          ...settings.notifications,
                          [item.key]: e.target.checked,
                        },
                      });
                      notify('Notification preference updated.');
                    }}
                    className="h-4 w-4 accent-[#635BDB]"
                  />
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {/* Account Settings */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#ECFDF5] text-[#16A37A]">
            <Shield className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#172033]">Account & Security (Clerk)</h2>
            <p className="text-xs text-[#64748B]">
              Signed in via Clerk as {user?.primaryEmailAddress?.emailAddress || profile.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => openUserProfile()}>
            <KeyRound className="h-4 w-4" /> Manage Security & Password in Clerk
          </Button>
          <Button variant="outline" onClick={handleExportDemoData}>
            <Download className="h-4 w-4" /> Export Preferences JSON
          </Button>
          <Button variant="danger" onClick={() => setResetModalOpen(true)}>
            <RotateCcw className="h-4 w-4" /> Reset Learning Data
          </Button>
        </div>
      </section>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Learning Demo Data?"
        description="This restores sample sessions, predictions, tutor conversations, and learning progress back to starter defaults while keeping you signed into Clerk."
        footer={
          <>
            <Button variant="outline" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemoState();
                setResetModalOpen(false);
              }}
            >
              Confirm Reset
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-[#64748B]">
          Your Clerk authentication session will stay active; only local CodeFlow AI practice records will reset.
        </p>
      </Modal>
    </div>
  );
}
