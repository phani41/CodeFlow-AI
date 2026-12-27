import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { UserButton } from '@clerk/react';
import { Bell, CheckCheck, Code2, Menu, Settings, ShieldCheck, User } from 'lucide-react';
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
  const setMobileNavOpen = useAppStore((s) => s.setMobileNavOpen);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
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
          <ShieldCheck className="h-3.5 w-3.5 text-[#16A37A]" />
          Clerk Auth Active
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
            onClick={() => setNotifOpen((prev) => !prev)}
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
                {notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#64748B]">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <Link
                      key={item.id}
                      to={item.link}
                      onClick={() => {
                        void markNotificationRead(item.id);
                        setNotifOpen(false);
                      }}
                      className={cn(
                        'block w-full px-3 py-2.5 text-left transition-colors hover:bg-[#F8FAFC]',
                        !item.read && 'bg-[#EEF0FF]/40'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#172033]">{item.title}</span>
                        <span className="text-[10px] text-[#64748B]">
                          {item.time || (item.createdAt ? item.createdAt.slice(0, 10) : '')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                        {item.description}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Clerk UserButton */}
        <div className="flex items-center pl-1">
          <UserButton showName>
            <UserButton.MenuItems>
              <UserButton.Link
                label="Learning Profile"
                labelIcon={<User className="h-4 w-4" />}
                href="/profile"
              />
              <UserButton.Link
                label="Workspace Settings"
                labelIcon={<Settings className="h-4 w-4" />}
                href="/settings"
              />
            </UserButton.MenuItems>
          </UserButton>
        </div>
      </div>
    </header>
  );
}
