import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (options) => {
      const opts = typeof options === 'string' ? { message: options } : options || {};
      const message = String(opts.message || '').trim();
      if (!message) return;

      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }

      const hasUndo = typeof opts.onUndo === 'function';
      const duration = Number(opts.duration) || (hasUndo ? 5000 : 3200);

      setToast({
        id: Date.now(),
        message,
        variant: opts.variant || 'default',
        undoLabel: opts.undoLabel || 'Undo',
        onUndo: opts.onUndo || null
      });

      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, duration);
    },
    []
  );

  const value = useMemo(
    () => ({ toast, showToast, dismissToast }),
    [toast, showToast, dismissToast]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
