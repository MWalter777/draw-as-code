'use client';
import { trackEvent } from '../analytics/events';
import { create } from 'zustand';
import { useCallback } from 'react';
import { isLocale, setContentLocale, translate, type Locale, type MessageKey, type Vars } from '../i18n';

const KEY = 'dac:lang';

/**
 * Language fixed by the address on public pages (/es/... is Spanish, the rest English), whose
 * <html lang> comes from the server. Null in the studio (/app), which follows the saved choice.
 */
function pageLocale(): Locale | null {
  // The studio and the signed-in pages (workspace, reports, invitations) follow the saved choice.
  if (typeof location === 'undefined' || /^\/(app|projects|reports|invite)(\/|$)/.test(location.pathname)) return null;
  return /^\/es(\/|$)/.test(location.pathname) ? 'es' : 'en';
}

/** Only the studio sets <html lang> itself; public pages keep the server's value. */
const setDocLang = (l: Locale) => { if (typeof document !== 'undefined' && pageLocale() === null) document.documentElement.lang = l; };

function initial(): Locale {
  if (typeof window === 'undefined') return 'en';
  const fixed = pageLocale();
  if (fixed) return fixed;
  try {
    const saved = localStorage.getItem(KEY);
    if (isLocale(saved)) return saved;
  } catch { /* storage blocked */ }
  // English unless the visitor picked another language (switcher, /es page or ?lang= link).
  return 'en';
}

interface LocaleState { locale: Locale; setLocale: (l: Locale) => void }

export const useLocale = create<LocaleState>((set) => {
  const locale = initial();
  setContentLocale(locale);
  setDocLang(locale);
  return {
    locale,
    setLocale: (l) => {
      setContentLocale(l);
      try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
      setDocLang(l);
      if (l !== useLocale.getState().locale) trackEvent('language_changed', { locale: l, section: 'studio' });
      set({ locale: l });
    },
  };
});

/** React hook: `const t = useT(); t('top.share')`. Re-renders on language change. */
export function useT() {
  const locale = useLocale((s) => s.locale);
  return useCallback((key: MessageKey, vars?: Vars) => translate(locale, key, vars), [locale]);
}
