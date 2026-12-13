import { useToast } from '../context/ToastContext.jsx';

export function ToastContainer() {
  const { toast, dismissToast } = useToast();

  return (
    <div id="ff-toast-region" className="ff-toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div
          key={toast.id}
          className={`ff-toast ff-toast--${toast.variant}`}
          role={toast.variant === 'error' ? 'alert' : 'status'}
        >
          <span className="ff-toast-message">{toast.message}</span>
          <div className="ff-toast-actions">
            {toast.onUndo && (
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
      )}
    </div>
  );
}
