'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle, XCircle, AlertCircle, X, Loader2 } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'loading';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => string;
  dismiss: (id: string) => void;
  success: (message: string) => string;
  error: (message: string) => string;
  loading: (message: string) => string;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    if (type !== 'loading') {
      setTimeout(() => dismiss(id), 5000);
    }
    return id;
  }, [dismiss]);

  const success = (msg: string) => showToast(msg, 'success');
  const error = (msg: string) => showToast(msg, 'error');
  const loading = (msg: string) => showToast(msg, 'loading');

  return (
    <ToastContext.Provider value={{ toast: showToast, dismiss, success, error, loading }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              className="pointer-events-auto"
            >
              <div className={`
                flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border backdrop-blur-md
                ${t.type === 'success' ? 'bg-green-50/90 border-green-200 text-green-800' : ''}
                ${t.type === 'error' ? 'bg-red-50/90 border-red-200 text-red-800' : ''}
                ${t.type === 'info' ? 'bg-stone-900/90 border-stone-800 text-white' : ''}
                ${t.type === 'loading' ? 'bg-blue-50/90 border-blue-200 text-blue-800' : ''}
              `}>
                {t.type === 'success' && <CheckCircle className="h-5 w-5 text-green-500" />}
                {t.type === 'error' && <XCircle className="h-5 w-5 text-red-500" />}
                {t.type === 'info' && <AlertCircle className="h-5 w-5 text-blue-400" />}
                {t.type === 'loading' && <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />}
                
                <p className="text-sm font-semibold">{t.message}</p>
                
                <button 
                  onClick={() => dismiss(t.id)}
                  className="ml-2 p-1 rounded-full hover:bg-black/5 transition-colors"
                >
                  <X className={`h-4 w-4 ${t.type === 'info' ? 'text-stone-400' : 'text-stone-400'}`} />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
}
