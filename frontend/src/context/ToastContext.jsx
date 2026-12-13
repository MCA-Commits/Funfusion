import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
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
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      const variant =
        opts.variant === 'error' || opts.variant === 'success' || opts.variant === 'warn'
          ? opts.variant
          : 'info';

      const nextToast = {
        id: Date.now(),
        message,
        variant,
        onUndo: typeof opts.onUndo === 'function' ? opts.onUndo : null,
        undoLabel: opts.undoLabel || 'Undo'
      };

      setToast(nextToast);

      const duration =
        Number(opts.duration) || (variant === 'error' || typeof opts.onUndo === 'function' ? 5000 : 3200);
      timerRef.current = setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, duration);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast, showToast, dismissToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
