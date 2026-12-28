import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { toFriendlyError } from '../utils/errorMessages';

const DialogContext = createContext(null);

const TYPE_STYLES = {
  error: {
    Icon: AlertCircle,
    iconBg: 'bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/60',
    btnBg: 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500/40',
    defaultTitle: 'Notice',
  },
  warning: {
    Icon: AlertTriangle,
    iconBg: 'bg-amber-100 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/60',
    btnBg: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500/40',
    defaultTitle: 'Please Check',
  },
  success: {
    Icon: CheckCircle2,
    iconBg: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60',
    btnBg: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500/40',
    defaultTitle: 'Done',
  },
  info: {
    Icon: Info,
    iconBg: 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/60',
    btnBg: 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500/40',
    defaultTitle: 'Information',
  },
};

export function DialogProvider({ children }) {
  const [queue, setQueue] = useState([]);
  const okButtonRef = useRef(null);

  const enqueueDialog = useCallback((config) => {
    return new Promise((resolve) => {
      setQueue((prev) => [...prev, { ...config, resolve }]);
    });
  }, []);

  const current = queue[0] || null;

  const closeCurrent = useCallback((result) => {
    setQueue((prev) => {
      if (prev.length === 0) return prev;
      const [head, ...rest] = prev;
      head.resolve(result);
      return rest;
    });
  }, []);

  const showAlert = useCallback((optionsOrMsg, maybeType = 'info') => {
    const opts = typeof optionsOrMsg === 'string'
      ? { message: optionsOrMsg, type: maybeType }
      : (optionsOrMsg || {});
    const type = opts.type || 'info';
    const meta = TYPE_STYLES[type] || TYPE_STYLES.info;
    return enqueueDialog({
      mode: 'alert',
      type,
      title: opts.title || meta.defaultTitle,
      message: opts.message || '',
      confirmText: opts.confirmText || 'OK',
    });
  }, [enqueueDialog]);

  const showError = useCallback((errOrMsg, title = 'Something Went Wrong', fallback = 'Something went wrong. Please try again.') => {
    return showAlert({
      type: 'error',
      title,
      message: toFriendlyError(errOrMsg, fallback),
      confirmText: 'OK',
    });
  }, [showAlert]);

  const showConfirm = useCallback((options) => {
    const opts = typeof options === 'string' ? { message: options } : (options || {});
    const type = opts.type || (opts.destructive ? 'error' : 'warning');
    return enqueueDialog({
      mode: 'confirm',
      type,
      destructive: Boolean(opts.destructive),
      title: opts.title || 'Please Confirm',
      message: opts.message || '',
      confirmText: opts.confirmText || 'Confirm',
      cancelText: opts.cancelText || 'Cancel',
    });
  }, [enqueueDialog]);

  useEffect(() => {
    if (!current) return undefined;
    const focusTimer = setTimeout(() => {
      okButtonRef.current?.focus();
    }, 30);
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCurrent(current.mode === 'confirm' ? false : undefined);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [current, closeCurrent]);

  const styleMeta = current ? (TYPE_STYLES[current.type] || TYPE_STYLES.info) : TYPE_STYLES.info;
  const Icon = styleMeta.Icon;

  return (
    <DialogContext.Provider value={{ showAlert, showError, showConfirm }}>
      {children}
      {current && createPortal(
        <div
          className="fixed inset-0 z-[1000010] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeCurrent(current.mode === 'confirm' ? false : undefined);
            }
          }}
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200/90 dark:border-slate-800 space-y-4 text-slate-800 dark:text-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${styleMeta.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="pt-0.5">
                  <h3 id="app-dialog-title" className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {current.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed whitespace-pre-line">
                    {current.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeCurrent(current.mode === 'confirm' ? false : undefined)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              {current.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeCurrent(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  {current.cancelText}
                </button>
              )}
              <button
                ref={okButtonRef}
                type="button"
                onClick={() => closeCurrent(current.mode === 'confirm' ? true : undefined)}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition cursor-pointer focus:outline-none focus:ring-2 ${
                  current.destructive
                    ? 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500/40'
                    : styleMeta.btnBg
                }`}
              >
                {current.confirmText}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    return {
      showAlert: () => Promise.resolve(),
      showError: () => Promise.resolve(),
      showConfirm: () => Promise.resolve(false),
    };
  }
  return ctx;
}
