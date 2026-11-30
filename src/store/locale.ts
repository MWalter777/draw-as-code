'use client';
import { create } from 'zustand';
import { useCallback } from 'react';
import { isLocale, setContentLocale, translate, type Locale, type MessageKey, type Vars } from '../i18n';

const KEY = 'dac:lang';

function initial(): Locale {
  if (typeof window === 'undefined') return 'en';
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
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  return {
    locale,
    setLocale: (l) => {
      setContentLocale(l);
      try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
      if (typeof document !== 'undefined') document.documentElement.lang = l;
      set({ locale: l });
    },
  };
});

/** React hook: `const t = useT(); t('top.share')`. Re-renders on language change. */
export function useT() {
  const locale = useLocale((s) => s.locale);
  return useCallback((key: MessageKey, vars?: Vars) => translate(locale, key, vars), [locale]);
}
