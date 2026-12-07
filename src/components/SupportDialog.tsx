'use client';
import { useEffect } from 'react';
import { Coffee, ExternalLink, Heart, X } from 'lucide-react';
import { trackEvent } from '../analytics/events';
import { translate, type Locale, type MessageKey } from '../i18n';
import { useLocale } from '../store/locale';
import { useSupport } from '../store/support';
import { useStore } from '../store/diagram';
import { supportLinks, type SupportLink } from '../support/config';
import { AdsToggle } from './AdSlot';

type Vars = Record<string, string | number>;

/** The landing page passes its own locale; the studio follows the language picker. */
function useTr(locale?: Locale) {
  const current = useLocale((s) => s.locale);
  const l = locale ?? current;
  return (k: MessageKey, v?: Vars) => translate(l, k, v);
}

const BRAND: Record<SupportLink['id'], string> = {
  kofi: '#13C3FF', bmc: '#FFDD00', paypal: '#003087', patreon: '#FF424D', github: '#DB61A2',
};

/** "Support draw-as-code" dialog: one card per donation platform. Links open in a new tab. */
export function SupportDialog({ locale }: { locale?: Locale }) {
  const open = useSupport((s) => s.open);
  const close = useSupport((s) => s.close);
  const iSupport = useSupport((s) => s.iSupport);
  const t = useTr(locale);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;
  const links = supportLinks();
  const dev = process.env.NODE_ENV === 'development';

  return (
    <div className="dac-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="dac-modal w-[460px] max-w-[calc(100vw-16px)] max-h-[calc(100dvh-16px)] overflow-y-auto text-[var(--text)]" role="dialog" aria-modal="true" aria-labelledby="support-title" data-testid="support-dialog">
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-sm shadow-rose-500/30">
              <Heart size={19} fill="currentColor" />
            </div>
            <div>
              <div id="support-title" className="text-[16px] font-semibold">{t('support.title')}</div>
              <div className="text-[12.5px] text-[var(--muted)]">{t('support.sub')}</div>
            </div>
          </div>
          <button className="dac-icon-btn" onClick={close} aria-label={t('common.close')}><X size={16} /></button>
        </div>

        <p className="px-5 pb-3 text-[13.5px] leading-relaxed text-[var(--muted)]">{t('support.body')}</p>

        <div className="grid gap-2 px-5" data-testid="support-links">
          {links.map((l) =>
            l.url ? (
              <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className="dac-support-link" onClick={() => trackEvent('support_link_clicked', { destination: l.id })} data-testid={`support-${l.id}`}>
                <span className="dac-support-dot" style={{ background: BRAND[l.id], color: l.id === 'bmc' ? '#0f172a' : '#fff' }}>{l.id === 'kofi' || l.id === 'bmc' ? <Coffee size={14} /> : <Heart size={13} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{l.name}</span>
                  <span className="block text-[11.5px] text-[var(--muted)]">{l.monthly ? t('support.monthlyOrOnce') : t('support.once')} · {t(`support.m.${l.id}` as MessageKey)}</span>
                </span>
                <ExternalLink size={14} className="shrink-0 text-[var(--muted)]" />
              </a>
            ) : (
              <div key={l.id} className="dac-support-link is-placeholder" aria-disabled="true" data-testid={`support-${l.id}`}>
                <span className="dac-support-dot" style={{ background: BRAND[l.id], color: l.id === 'bmc' ? '#0f172a' : '#fff' }}>{l.id === 'kofi' || l.id === 'bmc' ? <Coffee size={14} /> : <Heart size={13} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{l.name}</span>
                  <span className="block text-[11.5px] text-[var(--muted)]">{dev ? t('support.setEnv', { env: l.env }) : t('support.soon')}</span>
                </span>
              </div>
            ),
          )}
        </div>

        <div className="mx-5 mt-4 rounded-xl border border-[var(--border)] bg-[var(--hover)] p-3" data-testid="support-ads">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t('support.or')}</div>
          <AdsToggle label={t('ads.toggle')} hint={t('ads.toggleHint')} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3">
          <span className="text-[11.5px] text-[var(--muted)]">{t('support.free')}</span>
          <button className="dac-btn" onClick={iSupport} data-testid="support-already">{t('support.already')}</button>
        </div>
      </div>
    </div>
  );
}

/** Small reminder card shown after a few exports (see src/support/reminder.ts). */
export function SupportNudge() {
  const nudge = useSupport((s) => s.nudge);
  const openDialog = useSupport((s) => s.openDialog);
  const dismiss = useSupport((s) => s.dismissNudge);
  // Wait until the export dialog is closed, so the reminder isn't hidden behind it.
  const exportOpen = useStore((s) => s.exportOpen);
  const t = useTr();
  if (!nudge || exportOpen) return null;
  return (
    <div className="dac-support-nudge" role="status" data-testid="support-nudge">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-rose-500"><Heart size={16} fill="currentColor" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold">{t('support.nudgeTitle')}</div>
          <div className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">{t('support.nudgeBody')}</div>
          <div className="mt-2.5 flex gap-2">
            <button className="dac-btn dac-btn-primary" onClick={openDialog} data-testid="support-nudge-open"><Coffee size={13} /> {t('support.cta')}</button>
            <button className="dac-btn" onClick={dismiss} data-testid="support-nudge-later">{t('support.later')}</button>
          </div>
        </div>
        <button className="dac-icon-btn -mr-1 -mt-1" onClick={dismiss} aria-label={t('common.close')}><X size={14} /></button>
      </div>
    </div>
  );
}

/** Footer link for the (server-rendered) landing page: opens the same dialog. */
export function SupportFooterLink({ locale }: { locale: Locale }) {
  const openDialog = useSupport((s) => s.openDialog);
  return (
    <>
      <button type="button" onClick={openDialog} className="inline-flex items-center gap-1 hover:text-slate-800" data-testid="lp-support">
        <Heart size={13} className="text-rose-500" fill="currentColor" /> {translate(locale, 'support.short')}
      </button>
      <SupportDialog locale={locale} />
    </>
  );
}

/**
 * A visible "Support" button for the landing page (sticky nav and the support band).
 * It only opens the dialog; the page renders <SupportDialog> once, via SupportFooterLink.
 */
export function SupportButton({ locale, variant }: { locale: Locale; variant: 'nav' | 'band' }) {
  const openDialog = useSupport((s) => s.openDialog);
  const onClick = () => { trackEvent('support_clicked', { section: `landing_${variant}` }); openDialog(); };
  if (variant === 'nav') {
    return (
      <button type="button" onClick={onClick} className="lp-btn lp-btn-support" aria-label={translate(locale, 'support.button')} data-testid="lp-support-nav">
        <Heart size={15} fill="currentColor" /> <span className="hidden sm:inline">{translate(locale, 'support.short')}</span>
      </button>
    );
  }
  return (
    <div className="lp-support-band mx-auto flex max-w-5xl flex-col items-center gap-4 text-center sm:flex-row sm:text-left" data-testid="lp-support-band">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-500/10 text-rose-500"><Heart size={22} fill="currentColor" /></div>
      <div className="flex-1">
        <h2 className="text-[18px] font-semibold text-slate-900">{translate(locale, 'support.bandTitle')}</h2>
        <p className="mt-1 text-[14.5px] text-slate-600">{translate(locale, 'support.bandBody')}</p>
      </div>
      <button type="button" onClick={onClick} className="lp-btn lp-btn-support lp-btn-lg" data-testid="lp-support-band-btn">
        <Coffee size={17} /> {translate(locale, 'support.cta')}
      </button>
    </div>
  );
}
