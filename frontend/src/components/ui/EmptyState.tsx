import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#E5E7EB] bg-[#F8FAFC] px-6 py-10 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-[12px] bg-[#EEF0FF] text-[#635BDB]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#172033]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64748B]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
