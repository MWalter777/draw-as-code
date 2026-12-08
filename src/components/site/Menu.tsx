'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  href?: string;
  onSelect?: () => void;
  testId?: string;
  /** Draws a line above this item. */
  separated?: boolean;
}

/**
 * A button that opens a menu (WAI-ARIA menu button): arrows, Home and End move between items,
 * Escape closes and returns focus to the button, Tab or a click outside closes it.
 */
export function MenuButton({ label, button, buttonClass, items, header, menuClass, align = 'right', testId }: {
  label: string;
  button: ReactNode;
  buttonClass: string;
  items: MenuItem[];
  header?: ReactNode;
  menuClass: string;
  align?: 'left' | 'right';
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const itemsEls = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  useEffect(() => {
    if (!open) return;
    itemsEls()[0]?.focus();
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const onKey = (e: React.KeyboardEvent) => {
    const els = itemsEls();
    const i = els.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => { e.preventDefault(); els[(n + els.length) % els.length]?.focus(); };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(els.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div className="relative">
      <button
        ref={btn}
        className={buttonClass}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}
        data-testid={testId}
      >
        {button}
      </button>
      {open && (
        <div ref={menu} id={id} role="menu" aria-label={label} onKeyDown={onKey}
          className={`absolute top-[calc(100%+6px)] z-50 min-w-[220px] ${align === 'right' ? 'right-0' : 'left-0'} ${menuClass}`}>
          {header}
          {items.map((it) => {
            const content = <>{it.icon}<span>{it.label}</span></>;
            const cls = 'dac-menu-item flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] outline-none';
            return (
              <div key={it.label}>
                {it.separated && <div className="my-1 border-t border-current opacity-10" role="separator" />}
                {it.href
                  ? <a role="menuitem" tabIndex={-1} href={it.href} className={cls} data-testid={it.testId} onClick={() => setOpen(false)}>{content}</a>
                  : <button role="menuitem" tabIndex={-1} type="button" className={cls} data-testid={it.testId} onClick={() => { setOpen(false); btn.current?.focus(); it.onSelect?.(); }}>{content}</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
