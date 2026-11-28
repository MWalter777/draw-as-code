import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from './app-state';

export function Btn({ title, onPress, kind = 'default', disabled, testID, style, small }: {
  title: string; onPress: () => void; kind?: 'default' | 'primary' | 'danger' | 'ghost'; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const { ui } = useApp();
  const bg = kind === 'primary' ? ui.accent : kind === 'danger' ? ui.danger : kind === 'ghost' ? 'transparent' : ui.card;
  const fg = kind === 'primary' || kind === 'danger' ? '#fff' : ui.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: kind === 'default' ? ui.border : 'transparent', opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      <Text style={[styles.btnText, small && { fontSize: 13 }, { color: fg }]} numberOfLines={1}>{title}</Text>
    </Pressable>
  );
}

/** Round icon-like button with a short glyph (keeps the app free of icon fonts). */
export function IconBtn({ glyph, onPress, label, active, testID, size = 40 }: { glyph: string; onPress: () => void; label: string; active?: boolean; testID?: string; size?: number }) {
  const { ui } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      testID={testID}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? ui.accentSoft : 'transparent', opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={{ fontSize: size * 0.45, color: active ? ui.accent : ui.text, fontWeight: '700' }}>{glyph}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { ui } = useApp();
  return <View style={[styles.card, { backgroundColor: ui.card, borderColor: ui.border }, style]}>{children}</View>;
}

export function H({ children, size = 20 }: { children: ReactNode; size?: number }) {
  const { ui } = useApp();
  return <Text style={{ fontSize: size, fontWeight: '700', color: ui.text }} accessibilityRole="header">{children}</Text>;
}

export function P({ children, muted, size = 14.5, style }: { children: ReactNode; muted?: boolean; size?: number; style?: object }) {
  const { ui } = useApp();
  return <Text style={[{ fontSize: size, lineHeight: size * 1.45, color: muted ? ui.muted : ui.text }, style]}>{children}</Text>;
}

/** Bottom sheet built on Modal (no extra native dependency). */
export function Sheet({ visible, onClose, title, children, testID }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; testID?: string }) {
  const { ui, t } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.close')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: ui.card, paddingBottom: 16 + insets.bottom }]} testID={testID}>
          <View style={[styles.grip, { backgroundColor: ui.border }]} />
          <View style={styles.sheetHead}>
            {title ? <Text style={{ flex: 1, fontSize: 18, fontWeight: '700', color: ui.text }} numberOfLines={2}>{title}</Text> : <View style={{ flex: 1 }} />}
            <IconBtn glyph="✕" label={t('common.close')} onPress={onClose} size={36} testID="sheet-close" />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Chip({ label, active, onPress, color, testID }: { label: string; active?: boolean; onPress: () => void; color?: string; testID?: string }) {
  const { ui } = useApp();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[styles.chip, { borderColor: active ? 'transparent' : ui.border, backgroundColor: active ? (color ?? ui.accent) : ui.card }]}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: active ? '#fff' : ui.muted }}>{label}</Text>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  btn: { height: 46, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { height: 36, paddingHorizontal: 12, borderRadius: 10 },
  btnText: { fontSize: 15, fontWeight: '600' },
  card: { borderRadius: 16, borderWidth: 1, padding: 14 },
  backdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 8 },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 6 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, marginRight: 6, marginBottom: 6 },
});
