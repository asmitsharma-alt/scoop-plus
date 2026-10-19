import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { clsx } from 'clsx';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const borderStyles = {
          success: 'border-2 border-black bg-[#CCFF00] text-black shadow-[4px_4px_0px_#000]',
          error: 'border-2 border-black bg-[#FF5353] text-black shadow-[4px_4px_0px_#000]',
          info: 'border-2 border-black bg-[#C4B5FD] text-black shadow-[4px_4px_0px_#000]'
        };

        const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;

        return (
          <div
            key={toast.id}
            className={clsx(
              'pointer-events-auto p-3.5 rounded-xl flex items-start gap-3 transition-all duration-200 animate-in slide-in-from-right-5',
              borderStyles[toast.type]
            )}
          >
            <Icon className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1 pr-1">
              <p className="text-xs font-black uppercase tracking-wide">{toast.title}</p>
              {toast.description && (
                <p className="text-xs font-semibold opacity-90 mt-0.5">{toast.description}</p>
              )}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="p-1 hover:bg-black/10 rounded-md transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
