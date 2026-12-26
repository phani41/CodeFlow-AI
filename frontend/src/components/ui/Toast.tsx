import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function Toast() {
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-center gap-3 rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-3 text-sm font-medium text-[#172033] shadow-elevated"
        >
          {toast.variant === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A37A]" />}
          {toast.variant === 'info' && <Info className="h-4 w-4 shrink-0 text-[#635BDB]" />}
          {toast.variant === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="ml-2 rounded p-0.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#172033]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
