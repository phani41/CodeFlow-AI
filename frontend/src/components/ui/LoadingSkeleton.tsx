import { cn } from '../../utils/cn';

interface LoadingSkeletonProps {
  rows?: number;
  className?: string;
}

export function LoadingSkeleton({ rows = 3, className }: LoadingSkeletonProps) {
  return (
    <div className={cn('space-y-3', className)} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-12 animate-pulse rounded-[10px] bg-gradient-to-r from-[#E2E8F0] via-[#F1F5F9] to-[#E2E8F0]"
        />
      ))}
    </div>
  );
}
