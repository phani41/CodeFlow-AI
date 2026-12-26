import { Code2 } from 'lucide-react';
import { cn } from '../../utils/cn';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-bold tracking-tight text-[#172033]', className)}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#635BDB] text-white shadow-sm">
        <Code2 className="h-4 w-4" />
      </span>
      {!compact && (
        <span className="flex items-baseline gap-1 text-[17px]">
          <span>CodeFlow</span>
          <span className="rounded-md bg-[#EEF0FF] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[#635BDB]">
            AI
          </span>
        </span>
      )}
    </span>
  );
}
