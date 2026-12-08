'use client';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { installClickTracking, trackPageView } from '../analytics/autotrack';
import { BarChart3 } from 'lucide-react';
import { bootstrapScript, googleTag, savedConsent, setConsent, tagScriptUrl } from '../analytics/ga';
import { isLocale, translate, type Locale } from '../i18n';
import { isPrivatePath } from '../analytics/events';

/**
 * Visit counting:
 * - Vercel Web Analytics: cookieless, no banner. Served from this site (/_vercel/insights), so it
 *   only exists on Vercel deployments; enable it in Vercel → project → Analytics.
 * - Google Tag Manager / Analytics 4 (NEXT_PUBLIC_GTM_ID or NEXT_PUBLIC_GA_ID): cookieless until the
 *   visitor allows cookies.
 */
export function Analytics() {
  const tag = googleTag();
  const id = tag?.id;
  const onVercel = process.env.NEXT_PUBLIC_VERCEL_ENV === 'production';
  const [ask, setAsk] = useState(false);
  const [locale, setLocale] = useState<Locale>('en');
  const pathname = usePathname();
  // Invitation links carry a secret in the path: no analytics at all on those pages.
  const off = isPrivatePath(pathname ?? '');

  // Product analytics: marked clicks and outbound links (installed once), and one page_view per
  // navigation. Wait a tick so the new page's <title> and <html lang> are in place.
  useEffect(() => (off ? undefined : installClickTracking()), [off]);
  useEffect(() => {
    if (!pathname || off) return;
    const t = window.setTimeout(() => trackPageView(pathname), 60);
    return () => window.clearTimeout(t);
  }, [pathname]);

  useEffect(() => {
    if (!id || off) return;
    if (savedConsent() === null) setAsk(true);
    // Pages set <html lang> on mount; follow it for the banner text.
    const read = () => { const l = document.documentElement.lang; setLocale(isLocale(l) ? l : 'en'); };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    return () => mo.disconnect();
  }, [id]);

  const t = (k: 'consent.text' | 'consent.allow' | 'consent.deny' | 'consent.more') => translate(locale, k);
  const choose = (c: 'granted' | 'denied') => { setConsent(c); setAsk(false); };

  if (off) return null;
  return (
    <>
      {onVercel && (
        <>
          <Script id="vercel-insights-queue" strategy="afterInteractive">{'window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};'}</Script>
          <Script id="vercel-insights" strategy="afterInteractive" src="/_vercel/insights/script.js" />
        </>
      )}
      {tag && (
        <>
          <Script id="ga-bootstrap" strategy="afterInteractive">{bootstrapScript(tag)}</Script>
          <Script id="ga-lib" strategy="afterInteractive" src={tagScriptUrl(tag)} />
        </>
      )}
      {id && ask && (
        <div className="dac-consent" role="dialog" aria-live="polite" aria-label={t('consent.text')} data-testid="consent-banner">
          <BarChart3 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] leading-snug">
              {t('consent.text')}{' '}
              <a href={locale === 'en' ? '/privacy' : `/${locale}/privacy`} className="underline underline-offset-2">{t('consent.more')}</a>
            </p>
            <div className="mt-2 flex gap-2">
              <button className="dac-btn dac-btn-primary" onClick={() => choose('granted')} data-testid="consent-allow">{t('consent.allow')}</button>
              <button className="dac-btn" onClick={() => choose('denied')} data-testid="consent-deny">{t('consent.deny')}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
