import { createContext, useCallback, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export const ToastContext = createContext({
  showToast: () => {},
  dismissToast: () => {},
});

const VARIANT_STYLE = {
  success: 'border-teal/30 bg-surface text-ink',
  error: 'border-danger/35 bg-surface text-danger',
  info: 'border-primary/30 bg-surface text-ink',
};

const VARIANT_ICON = {
  success: <CheckCircle2 className="h-4 w-4 text-teal shrink-0" aria-hidden="true" />,
  error: <AlertCircle className="h-4 w-4 text-danger shrink-0" aria-hidden="true" />,
  info: <Info className="h-4 w-4 text-primary-ink shrink-0" aria-hidden="true" />,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, message = '', variant = 'info', duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, variant }]);

      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  const value = useMemo(
    () => ({
      showToast,
      dismissToast,
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Toast notifications"
          className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className={`rounded-lg border px-4 py-3 shadow-elevated flex items-start gap-2.5 ${
                VARIANT_STYLE[toast.variant] || VARIANT_STYLE.info
              }`}
            >
              <div className="mt-0.5">{VARIANT_ICON[toast.variant] || VARIANT_ICON.info}</div>
              <div className="min-w-0 flex-1">
                {toast.title && <p className="text-[13.5px] font-medium text-ink">{toast.title}</p>}
                {toast.message && (
                  <p className="text-xs text-ink-secondary mt-0.5">{toast.message}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-ink-secondary hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}
