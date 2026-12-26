import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';

interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: ReactNode;
  error?: string;
  hint?: string;
  rightSlot?: ReactNode;
  labelRight?: ReactNode;
}

export function AuthInput({
  id,
  label,
  icon,
  error,
  hint,
  rightSlot,
  labelRight,
  className,
  ...props
}: AuthInputProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[11px] font-semibold text-[#172033]">
          {label}
        </label>
        {labelRight}
      </div>

      <div className="group relative">
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 transition-colors duration-150',
            error
              ? 'text-red-500'
              : 'text-[#64748B] group-focus-within:text-[#635BDB]'
          )}
        >
          {icon}
        </span>

        <input
          id={id}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-10 w-full rounded-[10px] border bg-[#F8FAFC] pl-9 text-sm text-[#172033] placeholder-[#94A3B8] transition-all duration-150 outline-none',
            rightSlot ? 'pr-9' : 'pr-3',
            error
              ? 'border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
              : 'border-[#E5E7EB] hover:border-[#CBD5E1] focus:border-[#635BDB] focus:bg-white focus:ring-4 focus:ring-[#635BDB]/10',
            className
          )}
          {...props}
        />

        {rightSlot && (
          <div className="absolute right-2 top-1/2 -translate-y-1/2">{rightSlot}</div>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-[11px] font-medium leading-tight text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[10px] leading-tight text-[#64748B]">{hint}</p>
      ) : null}
    </div>
  );
}
