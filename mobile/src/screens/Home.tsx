import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TEMPLATES, TEMPLATE_CATEGORIES, type Template, type TemplateCategory } from '../../../src/library/templates';
import { loadTemplate } from '../../../src/library/load';
import { renderToSvg } from '../../../src/render/svg';
import { emptyDiagram, uid, type Diagram } from '../../../src/model/types';
import { LOCALES, templateCategoryTitle, templateText } from '../../../src/i18n';
import { decodeShare, shareFromHash } from '../../../src/io/share';
import { useApp, type ThemePref } from '../app-state';
import { deleteAllDocs, deleteDoc, listDocs, saveDoc, type DocMeta } from '../storage';
import { Btn, Card, Chip, H, P } from '../ui';
import { Logo } from './Header';
import type { LegalKind } from './Legal';

type Tab = 'mine' | 'templates' | 'settings';

export function HomeScreen({ onOpen, onOpenLegal, initialTab = 'mine' }: { onOpen: (id: string) => void; onOpenLegal: (k: LegalKind) => void; initialTab?: Tab }) {
  const { ui, t } = useApp();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>(initialTab);
  const tabs: { id: Tab; label: string; glyph: string }[] = [
    { id: 'mine', label: t('app.myDiagrams'), glyph: '▤' },
    { id: 'templates', label: t('app.templates'), glyph: '◇' },
    { id: 'settings', label: t('app.settings'), glyph: '⚙' },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: ui.bg }}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 18, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Logo />
        <View>
          <Text style={{ fontSize: 19, fontWeight: '800', color: ui.text }}>draw-as-code</Text>
          <Text style={{ fontSize: 12.5, color: ui.muted }}>{t('app.tagline')}</Text>
        </View>
      </View>
      <View style={{ flex: 1 }}>
        {tab === 'mine' && <Mine onOpen={onOpen} goTemplates={() => setTab('templates')} />}
        {tab === 'templates' && <Templates onOpen={onOpen} />}
        {tab === 'settings' && <Settings onOpenLegal={onOpenLegal} />}
      </View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: ui.border, backgroundColor: ui.card, paddingBottom: insets.bottom }} accessibilityRole="tablist">
        {tabs.map((x) => (
          <Pressable key={x.id} onPress={() => setTab(x.id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 9 }} accessibilityRole="tab" accessibilityState={{ selected: tab === x.id }} testID={`tab-${x.id}`}>
            <Text style={{ fontSize: 18, color: tab === x.id ? ui.accent : ui.muted }}>{x.glyph}</Text>
            <Text style={{ fontSize: 12, fontWeight: '600', color: tab === x.id ? ui.accent : ui.muted }}>{x.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/* ---------------- My diagrams ---------------- */

function Mine({ onOpen, goTemplates }: { onOpen: (id: string) => void; goTemplates: () => void }) {
  const { ui, t, locale } = useApp();
  const [docs, setDocs] = useState<DocMeta[] | null>(null);
  const [link, setLink] = useState('');
  const refresh = useCallback(() => { listDocs().then(setDocs); }, []);
  useEffect(refresh, [refresh]);

  const create = async () => {
    const d = emptyDiagram(t('app.untitled'));
    await saveDoc(d);
    onOpen(d.id);
  };
  const openLink = async (text = link) => {
    const enc = shareFromHash(text.trim().includes('#') ? text.trim() : `#share=${text.trim()}`);
    if (!enc) { Alert.alert(t('app.openLink'), t('app.invalidLink')); return; }
    try {
      const d = await decodeShare(enc);
      await saveDoc(d);
      setLink('');
      onOpen(d.id);
    } catch {
      Alert.alert(t('app.openLink'), t('app.invalidLink'));
    }
  };
  const paste = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) { setLink(text); openLink(text); }
  };
  const remove = (m: DocMeta) => {
    Alert.alert(t('app.deleteConfirm', { name: m.name }), t('app.deleteMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => { await deleteDoc(m.id); refresh(); } },
    ]);
  };

  return (
    <FlatList
      data={docs ?? []}
      keyExtractor={(m) => m.id}
      contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }}
      testID="mine-list"
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title={`+  ${t('app.newDiagram')}`} kind="primary" onPress={create} style={{ flex: 1 }} testID="new-diagram" />
            <Btn title={t('app.templates')} onPress={goTemplates} style={{ flex: 1 }} />
          </View>
          <Card>
            <Text style={{ fontSize: 14, fontWeight: '600', color: ui.text, marginBottom: 8 }}>{t('app.openLink')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={link}
                onChangeText={setLink}
                placeholder={t('app.openLinkPh')}
                placeholderTextColor={ui.muted}
                autoCapitalize="none"
                autoCorrect={false}
                style={{ flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: ui.border, backgroundColor: ui.input, color: ui.text, paddingHorizontal: 10 }}
                onSubmitEditing={() => openLink()}
                testID="link-input"
              />
              {link ? <Btn small title={t('app.open')} onPress={() => openLink()} /> : <Btn small title={t('app.paste')} onPress={paste} />}
            </View>
          </Card>
          {docs && docs.length === 0 ? <P muted style={{ textAlign: 'center', marginTop: 24 }}>{t('app.emptyMine')}</P> : null}
        </View>
      }
      renderItem={({ item: m }) => (
        <Pressable onPress={() => onOpen(m.id)} onLongPress={() => remove(m)} accessibilityRole="button" testID={`doc-${m.id}`}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 15.5, fontWeight: '600', color: ui.text }} numberOfLines={1}>{m.name}</Text>
              <Text style={{ fontSize: 12.5, color: ui.muted, marginTop: 2 }}>
                {t('lib.nodesCount', { n: m.nodes })} · {m.flows === 1 ? t('lib.flow') : t('lib.flows', { count: m.flows })} · {new Date(m.updatedAt).toLocaleDateString(locale)}
              </Text>
            </View>
            <Pressable onPress={() => remove(m)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
              <Text style={{ fontSize: 18, color: ui.muted }}>🗑</Text>
            </Pressable>
          </Card>
        </Pressable>
      )}
    />
  );
}

/* ---------------- Templates ---------------- */

const thumbCache = new Map<string, Diagram>();

const TemplateCard = memo(function TemplateCard({ tpl, onPick }: { tpl: Template; onPick: (tpl: Template) => void }) {
  const { ui, t, theme, locale } = useApp();
  const [d, setD] = useState<Diagram | undefined>(thumbCache.get(tpl.id));
  useEffect(() => {
    if (d) return;
    let alive = true;
    loadTemplate(tpl.id).then((x) => { thumbCache.set(tpl.id, x); if (alive) setD(x); }).catch(() => {});
    return () => { alive = false; };
  }, [tpl.id, d]);
  const svg = useMemo(() => (d ? renderToSvg(d, { theme, padding: 24, idPrefix: `t${tpl.id}`, background: false }).svg.replace(/<rect [^>]*filter="url\(#[^)]*\)"\/>/g, '') : undefined), [d, theme, locale]);
  const txt = templateText(tpl, locale);
  return (
    <Pressable onPress={() => onPick(tpl)} accessibilityRole="button" accessibilityLabel={txt.name} testID={`tpl-${tpl.id}`}>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <View style={{ height: 150, backgroundColor: theme === 'dark' ? '#0f1626' : '#f8fafc', padding: 8 }}>
          {svg ? <SvgXml xml={svg} width="100%" height="100%" /> : null}
        </View>
        <View style={{ padding: 12 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: ui.accent, textTransform: 'uppercase', letterSpacing: 0.6 }}>{templateCategoryTitle(tpl.category, locale)}</Text>
          <Text style={{ fontSize: 16, fontWeight: '700', color: ui.text, marginTop: 2 }}>{txt.name}</Text>
          <Text style={{ fontSize: 13.5, lineHeight: 19, color: ui.muted, marginTop: 3 }}>{txt.description}</Text>
          {d ? <Text style={{ fontSize: 12.5, fontWeight: '600', color: ui.accent, marginTop: 6 }}>▶ {d.flows.length === 1 ? t('lib.flow') : t('lib.flows', { count: d.flows.length })}</Text> : null}
        </View>
      </Card>
    </Pressable>
  );
});

function Templates({ onOpen }: { onOpen: (id: string) => void }) {
  const { locale } = useApp();
  const [cat, setCat] = useState<TemplateCategory | 'All'>('All');
  const list = TEMPLATES.filter((x) => cat === 'All' || x.category === cat);
  const pick = useCallback(async (tpl: Template) => {
    const d = structuredCloneSafe(thumbCache.get(tpl.id) ?? (await loadTemplate(tpl.id)));
    d.id = uid();
    d.name = templateText(tpl).name;
    await saveDoc(d);
    onOpen(d.id);
  }, [onOpen]);
  return (
    <FlatList
      data={list}
      keyExtractor={(x) => x.id}
      contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12 }}
      initialNumToRender={4}
      windowSize={5}
      testID="templates-list"
      ListHeaderComponent={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 6 }}>
          {(['All', ...TEMPLATE_CATEGORIES] as const).map((c) => (
            <Chip key={c} label={templateCategoryTitle(c, locale)} active={cat === c} onPress={() => setCat(c)} testID={`cat-${c}`} />
          ))}
        </ScrollView>
      }
      renderItem={({ item }) => <TemplateCard tpl={item} onPick={pick} />}
    />
  );
}

const structuredCloneSafe = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/* ---------------- Settings ---------------- */

function Settings({ onOpenLegal }: { onOpenLegal: (k: LegalKind) => void }) {
  const { ui, t, locale, setLocale, themePref, setThemePref } = useApp();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const themes: { id: ThemePref; label: string }[] = [
    { id: 'system', label: t('app.themeSystem') }, { id: 'light', label: t('common.light') }, { id: 'dark', label: t('common.dark') },
  ];
  const wipe = () => {
    Alert.alert(t('app.deleteAll'), t('app.deleteAllMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => { await deleteAllDocs(); Alert.alert(t('app.deletedAll')); } },
    ]);
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14 }} testID="settings">
      <Card>
        <H size={16}>{t('common.language')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          {LOCALES.map((l) => <Chip key={l.id} label={l.name} active={locale === l.id} onPress={() => setLocale(l.id)} testID={`lang-${l.id}`} />)}
        </View>
      </Card>
      <Card>
        <H size={16}>{t('app.theme')}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          {themes.map((x) => <Chip key={x.id} label={x.label} active={themePref === x.id} onPress={() => setThemePref(x.id)} />)}
        </View>
      </Card>
      <Card style={{ gap: 8 }}>
        <H size={16}>{t('app.legal')}</H>
        <Btn title={t('common.terms')} onPress={() => onOpenLegal('terms')} testID="open-terms" />
        <Btn title={t('common.privacy')} onPress={() => onOpenLegal('privacy')} testID="open-privacy" />
        <Btn title={t('app.deleteAll')} kind="danger" onPress={wipe} testID="delete-all" />
      </Card>
      <Card>
        <H size={16}>{t('app.about')}</H>
        <P muted style={{ marginTop: 6 }}>{t('app.aboutText')}</P>
        <P muted size={12.5} style={{ marginTop: 8, color: ui.muted }}>{t('app.version', { v: version })}</P>
      </Card>
    </ScrollView>
  );
}
