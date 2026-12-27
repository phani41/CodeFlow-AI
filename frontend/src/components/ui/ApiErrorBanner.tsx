import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface ApiErrorBannerProps {
  message: string;
  onRetry?: () => void;
  title?: string;
}

export function ApiErrorBanner({
  message,
  onRetry,
  title = 'Unable to load backend data',
}: ApiErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-900 shadow-card"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold text-red-900">{title}</p>
          <p className="mt-0.5 text-red-800">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      )}
    </div>
  );
}
