'use client';
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cloudText, type CloudKey } from '../../i18n/cloud';
import { useLocale } from '../../store/locale';
import { translate } from '../../i18n';
import { useDialog } from '../useDialog';
import { exportNative } from '../../io/native';
import type { Diagram } from '../../model/types';
import type { CloudError } from '../../cloud/client';

export function useCT() {
  const l = useLocale((s) => s.locale);
  return (k: CloudKey, v?: Record<string, string | number>) => cloudText(l, k, v);
}

/** Message for an API error code. */
export function errorText(ct: ReturnType<typeof useCT>, code: string | undefined): string {
  const key = `err.${code}` as CloudKey;
  return code && cloudText('en', key) ? ct(key) : ct('err.generic');
}
export const codeOf = (e: unknown) => (e as CloudError)?.code ?? 'generic';

/** Saves a diagram as a .dac.json file the user can import later. Nothing is uploaded. */
export function downloadDiagram(d: Diagram) {
  const blob = new Blob([exportNative(d)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(d.name || 'diagram').replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'diagram'}.dac.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Dialog shell matching the studio's other dialogs. Escape and the backdrop call onClose (never a destructive action). */
export function Modal({ title, onClose, children, width = 480, testId, icon }: { title: string; onClose: () => void; children: React.ReactNode; width?: number; testId?: string; icon?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const locale = useLocale((s) => s.locale);
  useDialog(ref, onClose);
  // Rendered on <body>: a modal opened from a list row or a drawer is not clipped or
  // positioned by those containers (transforms would trap a fixed element).
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="dac-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dac-modal max-h-[calc(100dvh-16px)] max-w-[calc(100vw-16px)] overflow-y-auto text-[var(--text)]" style={{ width }} role="dialog" aria-modal="true" aria-label={title} data-testid={testId} ref={ref} tabIndex={-1}>
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
          <div className="flex items-center gap-2.5">
            {icon}
            <h2 className="text-[16px] font-semibold">{title}</h2>
          </div>
          <button className="dac-icon-btn" onClick={onClose} aria-label={translate(locale, 'common.close')} data-testid="modal-close" data-dialog-close><X size={16} /></button>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Text with {terms} and {privacy} replaced by links to the legal pages. */
export function LegalLinks({ text, locale }: { text: string; locale: string }) {
  const base = locale === 'es' ? '/es' : '';
  const terms = locale === 'es' ? 'Términos de uso' : 'Terms of use';
  const privacy = locale === 'es' ? 'Política de privacidad' : 'Privacy policy';
  const parts = text.split(/(\{terms\}|\{privacy\})/);
  return (
    <>
      {parts.map((p, i) =>
        p === '{terms}' ? <a key={i} href={`${base}/terms`} target="_blank" rel="noopener" className="font-medium text-[var(--accent)] underline">{terms}</a>
        : p === '{privacy}' ? <a key={i} href={`${base}/privacy`} target="_blank" rel="noopener" className="font-medium text-[var(--accent)] underline">{privacy}</a>
        : <span key={i}>{p}</span>,
      )}
    </>
  );
}

export function Warn({ children, tone = 'amber', testId }: { children: React.ReactNode; tone?: 'amber' | 'rose' | 'sky'; testId?: string }) {
  const cls = tone === 'rose' ? 'border-rose-300 bg-rose-500/10 text-rose-800 dark:text-rose-200'
    : tone === 'sky' ? 'border-sky-300 bg-sky-500/10 text-sky-900 dark:text-sky-100'
    : 'border-amber-300 bg-amber-500/10 text-amber-900 dark:text-amber-100';
  return <div className={`rounded-xl border p-2.5 text-[12.5px] leading-relaxed ${cls}`} role="note" data-testid={testId}>{children}</div>;
}
