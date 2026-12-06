import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ToastContext, type ToastContextValue, type ToastItem } from './toast-context';

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastItem, 'id'>, durationMs = 5000) => {
      const id = nextId.current++;
      // Cap the stack so a burst of failures can't cover the screen.
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      toasts,
      notify,
      dismiss,
      success: (title, description) => notify({ variant: 'success', title, description }),
      error: (title, description) => notify({ variant: 'error', title, description }, 7000),
      info: (title, description) => notify({ variant: 'info', title, description }),
    }),
    [toasts, notify, dismiss]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}
