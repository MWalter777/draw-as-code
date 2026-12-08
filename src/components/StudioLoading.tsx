'use client';
import { useT } from '../store/locale';
import { LogoMark } from './LogoMark';

/** Shown while the studio code downloads: same frame as the app, so nothing jumps. */
export function StudioLoading() {
  const t = useT();
  return (
    <div className="dac-studio flex h-[100dvh] flex-col bg-[var(--bg)]" aria-busy="true" aria-label={t('common.loadingStudio')} suppressHydrationWarning>
      <div className="flex h-12 items-center gap-2 border-b border-[var(--border)] bg-[var(--panel)] px-3">
        <a href="/home" className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500" aria-label={t('common.home')} suppressHydrationWarning>
          <LogoMark size={23} />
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
