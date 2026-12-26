import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  Code2,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

const ROUTE_TITLES: Record<string, { section: string; page: string }> = {
  '/dashboard': { section: 'Overview', page: 'Dashboard' },
  '/playground': { section: 'Workspace', page: 'Code Playground' },
  '/predict': { section: 'Workspace', page: 'Predict Output' },
  '/simulator': { section: 'Workspace', page: 'What-If Simulator' },
  '/ai-tutor': { section: 'AI Learning', page: 'AI Tutor' },
  '/misconceptions': { section: 'AI Learning', page: 'Misconception Detector' },
  '/test-generator': { section: 'AI Learning', page: 'Test Generator' },
  '/bug-replay': { section: 'AI Learning', page: 'Bug Replay' },
  '/learning-path': { section: 'My Learning', page: 'Learning Path' },
  '/resources': { section: 'My Learning', page: 'Knowledge Base' },
  '/analytics': { section: 'My Learning', page: 'Progress Analytics' },
  '/history': { section: 'My Learning', page: 'History' },
  '/profile': { section: 'Account', page: 'Profile' },
  '/settings': { section: 'Account', page: 'Settings' },
};

export function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const setMobileNavOpen = useAppStore((s) => s.setMobileNavOpen);
  const profile = useAppStore((s) => s.profile);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const logout = useAppStore((s) => s.logout);
  const notify = useAppStore((s) => s.notify);

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const crumb = location.pathname.startsWith('/visualizer/')
    ? { section: 'Workspace', page: 'Execution Visualizer' }
    : ROUTE_TITLES[location.pathname] || { section: 'CodeFlow AI', page: 'Workspace' };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Open navigation drawer"
          className="grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] text-[#172033] hover:bg-[#F8FAFC] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
          <span className="hidden text-[#64748B] sm:inline">CodeFlow AI</span>
          <span className="hidden text-[#CBD5E1] sm:inline">/</span>
          <span className="hidden text-[#64748B] md:inline">{crumb.section}</span>
          <span className="hidden text-[#CBD5E1] md:inline">/</span>
          <span className="truncate font-semibold text-[#172033]">{crumb.page}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="hidden items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#64748B] md:inline-flex">
          <Sparkles className="h-3 w-3 text-[#635BDB]" />
          Frontend Demo Mode
        </span>

        <Link
          to="/playground"
          className="hidden items-center gap-1.5 rounded-[10px] bg-[#EEF0FF] px-3 py-1.5 text-xs font-semibold text-[#635BDB] transition-colors hover:bg-[#E2E5FF] sm:inline-flex"
        >
          <Code2 className="h-3.5 w-3.5" />
          Open Playground
        </Link>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label="Open notifications"
            className="relative grid h-9 w-9 place-items-center rounded-[10px] border border-[#E5E7EB] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#635BDB]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-[14px] border border-[#E5E7EB] bg-white p-2 shadow-elevated">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3 py-2">
                <span className="text-xs font-bold text-[#172033]">
                  Notifications ({unreadCount} unread)
                </span>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#635BDB] hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto">
                {notifications.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(item.id);
                      setNotifOpen(false);
                      navigate(item.link);
                    }}
                    className={cn(
                      'w-full px-3 py-2.5 text-left transition-colors hover:bg-[#F8FAFC]',
                      !item.read && 'bg-[#EEF0FF]/40'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#172033]">{item.title}</span>
                      <span className="text-[10px] text-[#64748B]">{item.time}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                      {item.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile menu */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Open student profile menu"
            className="flex items-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-white px-2 py-1.5 text-left hover:bg-[#F8FAFC]"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#635BDB] text-xs font-bold text-white">
              {profile.avatarInitials}
            </span>
            <span className="hidden text-xs md:block">
              <span className="block font-semibold text-[#172033]">{profile.name}</span>
              <span className="block text-[10px] text-[#64748B]">{profile.experience}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-[14px] border border-[#E5E7EB] bg-white p-1.5 shadow-elevated">
              <div className="border-b border-[#E5E7EB] px-3 py-2">
                <p className="text-xs font-bold text-[#172033]">{profile.name}</p>
                <p className="truncate text-[11px] text-[#64748B]">{profile.email}</p>
              </div>
              <Link
                to="/profile"
                onClick={() => setProfileOpen(false)}
                className="mt-1 flex items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC]"
              >
                <User className="h-3.5 w-3.5 text-[#64748B]" /> Profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC]"
              >
                <Settings className="h-3.5 w-3.5 text-[#64748B]" /> Settings
              </Link>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  logout();
                  notify('Signed out of CodeFlow AI.', 'info');
                  navigate('/');
                }}
                className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
