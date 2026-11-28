'use client';
import { useT } from '../store/locale';

/** Shown while the studio code downloads: same frame as the app, so nothing jumps. */
export function StudioLoading() {
  const t = useT();
  return (
    <div className="dac-studio flex h-[100dvh] flex-col bg-[var(--bg)]" aria-busy="true" aria-label={t('common.loadingStudio')} suppressHydrationWarning>
      <div className="flex h-12 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-3">
        <a href="/" className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500" aria-label={t('common.home')} suppressHydrationWarning>
          <svg width="16" height="16" viewBox="0 0 32 32" aria-hidden><circle cx="9" cy="16" r="4" fill="white" /><circle cx="23" cy="9" r="4" fill="white" /><circle cx="23" cy="23" r="4" fill="white" /><path d="M12 15l8-5M12 17l8 5" stroke="white" strokeWidth="2.4" /></svg>
        </a>
        <span className="text-[14px] font-bold">draw<span className="text-[var(--accent)]">-as-</span>code</span>
      </div>
      <div className="grid flex-1 place-items-center">
        <div className="flex flex-col items-center gap-3 text-[13px] text-[var(--muted)]">
          <span className="dac-spinner" />
          <span data-testid="studio-loading" suppressHydrationWarning>{t('common.loadingStudio')}</span>
        </div>
      </div>
    </div>
  );
}
