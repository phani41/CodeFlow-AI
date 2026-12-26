import { NavLink, useNavigate } from 'react-router-dom';
import { useClerk } from '@clerk/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  BrainCircuit,
  Bug,
  ChevronLeft,
  ChevronRight,
  Code2,
  GitCompareArrows,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Settings,
  Target,
  TestTube2,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { BrandLogo } from '../ui/BrandLogo';
import { cn } from '../../utils/cn';

interface NavGroup {
  label: string;
  items: { to: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/playground', label: 'Code Playground', icon: Code2 },
      { to: '/visualizer/latest', label: 'Execution Visualizer', icon: Activity },
      { to: '/predict', label: 'Predict Output', icon: Target },
      { to: '/simulator', label: 'What-If Simulator', icon: GitCompareArrows },
    ],
  },
  {
    label: 'AI Learning',
    items: [
      { to: '/ai-tutor', label: 'AI Tutor', icon: MessageCircle },
      { to: '/misconceptions', label: 'Misconception Detector', icon: BrainCircuit },
      { to: '/test-generator', label: 'Test Generator', icon: TestTube2 },
      { to: '/bug-replay', label: 'Bug Replay', icon: Bug },
    ],
  },
  {
    label: 'My Learning',
    items: [
      { to: '/learning-path', label: 'Learning Path', icon: GraduationCap },
      { to: '/resources', label: 'Knowledge Base', icon: BookOpen },
      { to: '/analytics', label: 'Progress Analytics', icon: BarChart3 },
      { to: '/history', label: 'History', icon: History },
    ],
  },
];

export function Sidebar() {
  const navigate = useNavigate();
  const { signOut } = useClerk();
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const mobileOpen = useAppStore((s) => s.mobileNavOpen);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const setMobileOpen = useAppStore((s) => s.setMobileNavOpen);
  const logout = useAppStore((s) => s.logout);
  const notify = useAppStore((s) => s.notify);

  const handleLogout = async () => {
    setMobileOpen(false);
    logout();
    await signOut(() => navigate('/', { replace: true }));
    notify('Signed out of CodeFlow AI.', 'info');
  };

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#E5E7EB] px-4">
        <NavLink
          to="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center"
        >
          <BrandLogo compact={collapsed && !isMobile} />
        </NavLink>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="grid h-8 w-8 place-items-center rounded-[10px] text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="grid h-7 w-7 place-items-center rounded-lg border border-[#E5E7EB] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary sidebar">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed && !isMobile ? label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] font-medium transition-colors',
                      collapsed && !isMobile && 'justify-center px-0',
                      isActive
                        ? 'bg-[#EEF0FF] font-semibold text-[#635BDB]'
                        : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        <div>
          {(!collapsed || isMobile) && (
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
              Account
            </p>
          )}
          <div className="space-y-0.5">
            <NavLink
              to="/profile"
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? 'Profile' : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] font-medium transition-colors',
                  collapsed && !isMobile && 'justify-center px-0',
                  isActive
                    ? 'bg-[#EEF0FF] font-semibold text-[#635BDB]'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]'
                )
              }
            >
              <User className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span>Profile</span>}
            </NavLink>
            <NavLink
              to="/settings"
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? 'Settings' : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] font-medium transition-colors',
                  collapsed && !isMobile && 'justify-center px-0',
                  isActive
                    ? 'bg-[#EEF0FF] font-semibold text-[#635BDB]'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172033]'
                )
              }
            >
              <Settings className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span>Settings</span>}
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              title={collapsed && !isMobile ? 'Logout' : undefined}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] font-medium text-[#64748B] transition-colors hover:bg-rose-50 hover:text-rose-700',
                collapsed && !isMobile && 'justify-center px-0'
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span>Logout</span>}
            </button>
          </div>
        </div>
      </nav>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-[#E5E7EB] bg-white transition-all duration-200 lg:block',
          collapsed ? 'w-[74px]' : 'w-[252px]'
        )}
      >
        {navContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-[264px] border-r border-[#E5E7EB] bg-white shadow-elevated">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
