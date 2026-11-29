import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  leaving?: boolean;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<number, number>>(new Map());

  const removeToast = useCallback((id: number) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }

    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
    );

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 300);
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);

      setToasts((prev) => {
        // Убираем дубликаты и ограничиваем стек до 2 последних уведомлений
        const filtered = prev.filter((t) => t.message !== message && !t.leaving);
        return [...filtered.slice(-1), { id, message, type, leaving: false }];
      });

      const timer = window.setTimeout(() => {
        removeToast(id);
      }, 2400);
      timersRef.current.set(id, timer);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Контейнер всплывающих уведомлений */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => {
          const style =
            toast.type === 'success'
              ? 'bg-white border-green-400/70 text-gray-900'
              : toast.type === 'error'
              ? 'bg-white border-red-400/70 text-gray-900'
              : 'bg-white border-blue-400/70 text-gray-900';

          const Icon =
            toast.type === 'success'
              ? CheckCircle2
              : toast.type === 'error'
              ? AlertCircle
              : Info;

          const iconColor =
            toast.type === 'success'
              ? 'text-[#16a34a]'
              : toast.type === 'error'
              ? 'text-[#ef4444]'
              : 'text-[#1d5bd8]';

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 shadow-lg transition-all duration-300 ease-in-out ${
                toast.leaving
                  ? 'opacity-0 translate-x-10 scale-95'
                  : 'opacity-100 translate-x-0 scale-100 animate-in fade-in slide-in-from-bottom-2'
              } ${style}`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${iconColor}`} />
              <span className="text-xs font-semibold flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-gray-400 hover:text-gray-700 p-0.5 focus:outline-none"
                aria-label="Закрыть уведомление"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
};
