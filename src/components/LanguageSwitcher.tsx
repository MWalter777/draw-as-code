'use client';
import { Languages } from 'lucide-react';
import { LOCALES, type Locale } from '../i18n';
import { useLocale, useT } from '../store/locale';

/** Compact language picker; lists every registered locale, so new languages appear automatically. */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const locale = useLocale((s) => s.locale);
  const setLocale = useLocale((s) => s.setLocale);
  const t = useT();
  return (
    <label className={`dac-lang ${className}`} title={t('common.language')}>
      <Languages size={14} aria-hidden />
      <select
        aria-label={t('common.language')}
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        data-testid="lang-select"
      >
        {LOCALES.map((l) => <option key={l.id} value={l.id}>{l.flag}</option>)}
      </select>
    </label>
  );
}
