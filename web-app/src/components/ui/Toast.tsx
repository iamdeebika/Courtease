import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { cn } from '../../utils/cn';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant, title?: string) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = 'info', title?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, variant, title }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} item={t} onClose={() => dismissToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const cfg = {
    success: {
      box: 'border-ce-mint-deep bg-white',
      icon: <CheckCircle2 className="h-5 w-5 text-ce-teal shrink-0" />,
    },
    error: {
      box: 'border-ce-red/30 bg-white',
      icon: <ShieldAlert className="h-5 w-5 text-ce-red shrink-0" />,
    },
    warning: {
      box: 'border-ce-gold/50 bg-white',
      icon: <AlertTriangle className="h-5 w-5 text-ce-amber-text shrink-0" />,
    },
    info: {
      box: 'border-ce-border bg-white',
      icon: <Info className="h-5 w-5 text-ce-navy shrink-0" />,
    },
  }[item.variant];

  return (
    <div
      className={cn(
        'pointer-events-auto rounded-xl border shadow-ce-elevated p-3.5 flex items-start gap-3 animate-ce-toast',
        cfg.box,
      )}
    >
      {cfg.icon}
      <div className="flex-1 min-w-0">
        {item.title && <p className="text-sm font-bold text-ce-navy">{item.title}</p>}
        <p className="text-sm text-ce-muted leading-snug">{item.message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="text-ce-muted hover:text-ce-navy p-0.5 rounded cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
