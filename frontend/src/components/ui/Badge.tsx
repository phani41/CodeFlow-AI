import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface BadgeProps {
  variant?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  children: ReactNode;
  className?: string;
}

const BADGE_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  default: 'bg-[#F1F5F9] text-[#475569] border-[#E5E7EB]',
  primary: 'bg-[#EEF0FF] text-[#635BDB] border-[#635BDB]/20',
  secondary: 'bg-[#F3F1FF] text-[#7C3AED] border-[#8B7CF6]/25',
  success: 'bg-[#ECFDF5] text-[#16A37A] border-[#16A37A]/20',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
};

export function Badge({ variant = 'default', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        BADGE_CLASSES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
