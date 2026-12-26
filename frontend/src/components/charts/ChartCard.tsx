import type { ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  heightClass?: string;
}

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  heightClass = 'h-64',
}: ChartCardProps) {
  return (
    <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#172033]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className={heightClass}>{children}</div>
    </section>
  );
}
