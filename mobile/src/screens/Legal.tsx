import { ScrollView, Text, View } from 'react-native';
import { PRIVACY, TERMS } from '../../../src/i18n/legal';
import { useApp } from '../app-state';
import { Header } from './Header';

export type LegalKind = 'terms' | 'privacy';

/** Full text of the terms of use or the privacy policy (shared with the website). */
export function LegalDocView({ kind }: { kind: LegalKind }) {
  const { locale, ui } = useApp();
  const doc = (kind === 'terms' ? TERMS : PRIVACY)[locale];
  return (
    <View>
      <Text style={{ fontSize: 26, fontWeight: '800', color: ui.text }} accessibilityRole="header">{doc.title}</Text>
      <Text style={{ marginTop: 4, fontSize: 13, color: ui.muted }}>{doc.updated}</Text>
      <Text style={{ marginTop: 14, fontSize: 15.5, lineHeight: 23, color: ui.text }}>{doc.intro}</Text>
      {doc.sections.map((s) => (
        <View key={s.h} style={{ marginTop: 18 }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: ui.text }}>{s.h}</Text>
          {s.p.map((p, i) => <Text key={i} style={{ marginTop: 6, fontSize: 15, lineHeight: 22, color: ui.text }}>{p}</Text>)}
        </View>
      ))}
    </View>
  );
}

export function LegalScreen({ kind, onBack }: { kind: LegalKind; onBack: () => void }) {
  const { ui, t } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: ui.bg }}>
      <Header title={kind === 'terms' ? t('common.terms') : t('common.privacy')} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} testID={`legal-${kind}`}>
        <LegalDocView kind={kind} />
      </ScrollView>
    </View>
  );
}
