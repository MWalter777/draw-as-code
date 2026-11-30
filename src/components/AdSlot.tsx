'use client';
import { useEffect, useRef } from 'react';
import { Megaphone } from 'lucide-react';
import { adsConfig, type AdsConfig } from '../ads/config';
import { useAds } from '../store/ads';
import { useT } from '../store/locale';
import { translate, type Locale, type MessageKey } from '../i18n';

declare global {
  interface Window {
    ethicalads?: { load: () => void };
    adsbygoogle?: unknown[];
  }
}

/** Adds a third-party script once per page. Only ever called after the visitor opted in. */
function loadScript(id: string, src: string, attrs: Record<string, string> = {}): Promise<void> {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) return existing.dataset.loaded ? Promise.resolve() : new Promise((r) => existing.addEventListener('load', () => r(), { once: true }));
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.id = id;
    s.src = src;
    s.async = true;
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => reject(new Error(`could not load ${src}`));
    document.head.appendChild(s);
  });
}

function NetworkAd({ cfg }: { cfg: AdsConfig }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    if (cfg.provider === 'ethicalads') {
      loadScript('dac-ethicalads', 'https://media.ethicalads.io/media/client/ethicalads.min.js')
        .then(() => { if (!cancelled) window.ethicalads?.load(); })
        .catch(() => {});
    } else if (cfg.provider === 'carbon') {
      // Carbon renders next to its own script tag, so the script goes inside the slot.
      el.innerHTML = '';
      const s = document.createElement('script');
      s.id = '_carbonads_js';
      s.async = true;
      s.src = `https://cdn.carbonads.com/carbon.js?serve=${encodeURIComponent(cfg.serve)}&placement=${encodeURIComponent(cfg.placement)}&format=cover`;
      el.appendChild(s);
    } else {
      loadScript('dac-adsense', `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cfg.client)}`, { crossorigin: 'anonymous' })
        .then(() => { if (!cancelled) (window.adsbygoogle = window.adsbygoogle || []).push({}); })
        .catch(() => {});
    }
    return () => { cancelled = true; if (cfg.provider === 'carbon') el.innerHTML = ''; };
  }, [cfg]);

  if (cfg.provider === 'ethicalads') return <div ref={box}><div data-ea-publisher={cfg.publisher} data-ea-type="image" className="dark" /></div>;
  if (cfg.provider === 'adsense') {
    return (
      <div ref={box}>
        <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={cfg.client} data-ad-slot={cfg.slot} data-ad-format="auto" data-full-width-responsive="true" />
      </div>
    );
  }
  return <div ref={box} className="dac-ad-carbon" />;
}

/**
 * An ad space. Renders nothing unless the visitor turned ads on.
 * - `panel`: bottom of the studio's left panel.
 * - `page`: a centered box on the public pages (landing, templates), above the footer.
 * Public pages pass their `locale`; the studio uses its own language setting.
 */
export function AdSlot({ variant = 'panel', locale }: { variant?: 'panel' | 'page'; locale?: Locale } = {}) {
  const enabled = useAds((s) => s.enabled);
  const setEnabled = useAds((s) => s.setEnabled);
  const studioT = useT();
  const t = (k: MessageKey) => (locale ? translate(locale, k) : studioT(k));
  useEffect(() => useAds.getState().hydrate(), []);
  if (!enabled) return null;
  const cfg = adsConfig();
  const dev = process.env.NODE_ENV === 'development';
  const ad = (
    <aside className={variant === 'page' ? 'dac-ad dac-ad-page' : 'dac-ad'} aria-label={t('ads.label')} data-testid={variant === 'page' ? 'ad-slot-page' : 'ad-slot'}>
      <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
        <span>{t('ads.label')}</span>
        <button className="normal-case tracking-normal hover:text-[var(--text)]" onClick={() => setEnabled(false)} data-testid="ad-hide">{t('ads.hide')}</button>
      </div>
      {cfg ? (
        <NetworkAd cfg={cfg} />
      ) : (
        <div className="dac-ad-placeholder" data-testid="ad-placeholder">
          <Megaphone size={16} className="shrink-0 text-[var(--accent)]" />
          <span>{dev ? t('ads.placeholderDev') : t('ads.placeholder')}</span>
        </div>
      )}
    </aside>
  );
  return variant === 'page' ? <div className="px-4 pb-12 sm:px-6">{ad}</div> : ad;
}

/** On/off switch used in the support dialog. Shows the saved choice on every page. */
export function AdsToggle({ label, hint }: { label: string; hint: string }) {
  const enabled = useAds((s) => s.enabled);
  const setEnabled = useAds((s) => s.setEnabled);
  useEffect(() => useAds.getState().hydrate(), []);
  return (
    <label className="flex cursor-pointer items-start gap-3" data-testid="ads-toggle-row">
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold">{label}</span>
        <span className="block text-[11.5px] leading-snug text-[var(--muted)]">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={enabled}
        aria-label={label}
        onChange={(e) => setEnabled(e.target.checked)}
        className="dac-switch mt-0.5"
        data-testid="ads-toggle"
      />
    </label>
  );
}
