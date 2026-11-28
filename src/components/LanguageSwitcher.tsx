'use client';
import { Languages } from 'lucide-react';
import { LOCALES, type Locale } from '../i18n';
import { useLocale, useT } from '../store/locale';
import { Dropdown } from './Dropdown';

/** Language picker in the studio's own dropdown style; lists every registered locale. */
export function LanguageSwitcher() {
  const locale = useLocale((s) => s.locale);
  const setLocale = useLocale((s) => s.setLocale);
  const t = useT();
  const cur = LOCALES.find((l) => l.id === locale);
  return (
    <Dropdown<Locale>
      compact
      placement="down"
      align="right"
      value={locale}
      items={LOCALES.map((l) => ({ value: l.id, label: l.name, hint: l.flag }))}
      onChange={setLocale}
      title={t('common.language')}
      header={t('common.language')}
      icon={<Languages size={13} className="shrink-0" />}
      triggerLabel={cur?.flag}
      testId="lang-select"
    />
  );
}
