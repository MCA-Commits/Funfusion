import React from 'react';
import { useToast } from '../context/ToastContext';

export default function ToastRegion() {
  const { toast, dismissToast } = useToast();

  if (!toast) return null;

  const variantClass =
    toast.variant === 'error'
      ? ' ff-toast--error'
      : toast.variant === 'warn'
        ? ' ff-toast--warn'
        : toast.variant === 'success'
          ? ' ff-toast--success'
          : '';

  return (
    <div id="ff-toast-region" className="ff-toast-region" aria-live="polite" aria-atomic="true">
      <div className={`ff-toast${variantClass}`} role="status">
        <span className="ff-toast-message">{toast.message}</span>
        <div className="ff-toast-actions">
          {typeof toast.onUndo === 'function' && (
            <button
              type="button"
              className="ff-toast-undo"
              onClick={() => {
                const undoFn = toast.onUndo;
                dismissToast();
                undoFn();
              }}
            >
              {toast.undoLabel}
            </button>
          )}
          <button
            type="button"
            className="ff-toast-close"
            aria-label="Dismiss notification"
            onClick={dismissToast}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
