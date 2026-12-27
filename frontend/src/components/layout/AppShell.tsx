import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../utils/cn';

export function AppShell() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);

  return (
    <div className="relative z-10 min-h-screen bg-transparent text-[#172033]">
      <Sidebar />
      <div
        className={cn(
          'flex min-h-screen flex-col transition-all duration-200',
          collapsed ? 'lg:pl-[74px]' : 'lg:pl-[252px]'
        )}
      >
        <Header />
        <main className="relative z-10 mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="flex min-h-[260px] flex-col items-center justify-center gap-2.5 text-[#64748B]">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#E5E7EB] border-t-[#635BDB]" />
                <span className="text-xs font-medium">Loading workspace…</span>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
