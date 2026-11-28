import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LOCALES } from '../../../src/i18n';
import { LEGAL_VERSION } from '../../../src/i18n/legal';
import { useApp } from '../app-state';
import { Btn, Chip, P } from '../ui';
import { Logo } from './Header';
import type { LegalKind } from './Legal';

/** First run (and after the legal texts change): pick a language and accept the terms. */
export function WelcomeScreen({ onOpenLegal }: { onOpenLegal: (k: LegalKind) => void }) {
  const { ui, t, locale, setLocale, acceptTerms, acceptedTerms } = useApp();
  const insets = useSafeAreaInsets();
  const [checked, setChecked] = useState(false);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: ui.bg }} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32, flexGrow: 1 }} testID="welcome">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Logo size={44} />
        <Text style={{ fontSize: 22, fontWeight: '800', color: ui.text }}>draw-as-code</Text>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 24 }}>
        {LOCALES.map((l) => <Chip key={l.id} label={l.name} active={locale === l.id} onPress={() => setLocale(l.id)} testID={`welcome-lang-${l.id}`} />)}
      </View>
      <Text style={{ marginTop: 20, fontSize: 30, fontWeight: '800', color: ui.text, lineHeight: 36 }} accessibilityRole="header">{t('app.welcomeTitle')}</Text>
      <P muted size={16} style={{ marginTop: 10 }}>{t('app.welcomeText')}</P>
      {acceptedTerms && acceptedTerms !== LEGAL_VERSION ? <P muted size={13} style={{ marginTop: 10 }}>{t('app.termsUpdated')}</P> : null}

      <View style={{ flex: 1, minHeight: 32 }} />
      <Btn title={t('app.readTerms')} onPress={() => onOpenLegal('terms')} kind="ghost" testID="read-terms" />
      <Btn title={t('app.readPrivacy')} onPress={() => onOpenLegal('privacy')} kind="ghost" testID="read-privacy" />
      <Pressable
        onPress={() => setChecked(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        testID="accept-check"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }}
      >
        <View style={{ width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: checked ? ui.accent : ui.muted, backgroundColor: checked ? ui.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {checked ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}
        </View>
        <Text style={{ flex: 1, fontSize: 15, color: ui.text }}>{t('app.accept')}</Text>
      </Pressable>
      <Btn title={t('app.continue')} kind="primary" disabled={!checked} onPress={() => acceptTerms(LEGAL_VERSION)} testID="accept-continue" />
    </ScrollView>
  );
}
