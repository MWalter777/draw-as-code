import { useEffect, useRef, useState } from 'react';
import { Check, ChevronUp } from 'lucide-react';

export interface DropdownItem<T> { value: T; label: string; hint?: string; color?: string }

/** Small custom dropdown that opens upward (used in the floating play bar). */
export function Dropdown<T extends string | number>({
  value, items, onChange, title, testId, compact, header,
}: {
  value: T | undefined;
  items: DropdownItem<T>[];
  onChange: (v: T) => void;
  title: string;
  testId?: string;
  compact?: boolean;
  header?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const cur = items.find((i) => i.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        className={`dac-dd-trigger ${compact ? 'compact' : ''} ${open ? 'open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title={title}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid={testId}
      >
        {cur?.color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cur.color, boxShadow: `0 0 0 3px ${cur.color}2a` }} />}
        <span className="truncate">{cur?.label ?? '—'}</span>
        <ChevronUp size={13} className={`shrink-0 text-[var(--muted)] transition-transform ${open ? '' : 'rotate-180'}`} />
      </button>
      {open && (
        <div className="dac-dd-menu" role="listbox">
          {header && <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{header}</div>}
          {items.map((i) => (
            <button
              key={String(i.value)}
              role="option"
              aria-selected={i.value === value}
              className={`dac-dd-item ${i.value === value ? 'on' : ''}`}
              onClick={() => { onChange(i.value); setOpen(false); }}
              data-testid={testId ? `${testId}-opt` : undefined}
            >
              {i.color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: i.color }} />}
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate">{i.label}</span>
                {i.hint && <span className="block text-[10.5px] font-normal text-[var(--muted)]">{i.hint}</span>}
              </span>
              {i.value === value && <Check size={13} className="shrink-0 text-[var(--accent)]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
