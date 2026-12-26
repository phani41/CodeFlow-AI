import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface StatCardProps {
  label: string;
  value: string | number;
  note: string;
  icon: ReactNode;
  trend?: string;
  tone?: 'primary' | 'secondary' | 'success' | 'slate';
}

const TONE_MAP: Record<NonNullable<StatCardProps['tone']>, string> = {
  primary: 'bg-[#EEF0FF] text-[#635BDB]',
  secondary: 'bg-[#F3F1FF] text-[#8B7CF6]',
  success: 'bg-[#ECFDF5] text-[#16A37A]',
  slate: 'bg-[#F1F5F9] text-[#475569]',
};

export function StatCard({ label, value, note, icon, trend, tone = 'primary' }: StatCardProps) {
  return (
    <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-card transition-shadow hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <span className={cn('grid h-10 w-10 place-items-center rounded-[10px]', TONE_MAP[tone])}>
          {icon}
        </span>
        {trend && (
          <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#16A37A]">
            {trend}
          </span>
        )}
      </div>
      <div className="mt-4">
        <p className="text-xs font-medium text-[#64748B]">{label}</p>
        <p className="mt-1 text-2xl font-bold tracking-tight text-[#172033]">{value}</p>
        <p className="mt-1.5 text-xs text-[#64748B]">{note}</p>
      </div>
    </div>
  );
}
