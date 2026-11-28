import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { useStore } from '../store/diagram';

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="dac-toast pointer-events-auto" role="status">
          {t.kind === 'success' ? <CheckCircle2 size={15} className="text-emerald-500" /> : t.kind === 'error' ? <AlertCircle size={15} className="text-rose-500" /> : <Info size={15} className="text-sky-500" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
