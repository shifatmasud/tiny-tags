import { useCallback, useEffect, useRef, useState } from 'react';

export type ToastKind = 'check' | 'bag';

export interface ToastItem {
  readonly id: number;
  readonly msg: string;
  readonly kind: ToastKind;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);
  const toastTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (msg: string, kind: ToastKind = 'check') => {
      const id = toastIdRef.current++;
      setToasts((prev) => {
        const next: ToastItem[] = [{ id, msg, kind }, ...prev];
        if (next.length > 4) {
          next.slice(4).forEach((d) => {
            const t = toastTimersRef.current.get(d.id);
            if (t) {
              clearTimeout(t);
              toastTimersRef.current.delete(d.id);
            }
          });
        }
        return next.slice(0, 4);
      });
      const timer = setTimeout(() => dismissToast(id), 3400);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  return { toasts, showToast, dismissToast };
}
