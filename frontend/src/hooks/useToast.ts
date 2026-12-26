import { useAppStore } from '../store/useAppStore';

export function useToast() {
  const notify = useAppStore((s) => s.notify);
  return { notify };
}
