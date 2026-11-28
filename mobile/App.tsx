import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LEGAL_VERSION } from '../src/i18n/legal';
import { decodeShare, shareFromHash } from '../src/io/share';
import { AppStateProvider, useApp } from './src/app-state';
import { saveDoc } from './src/storage';
import { WelcomeScreen } from './src/screens/Welcome';
import { HomeScreen } from './src/screens/Home';
import { EditorScreen } from './src/screens/Editor';
import { LegalScreen, type LegalKind } from './src/screens/Legal';

type Route = { name: 'home' } | { name: 'editor'; id: string } | { name: 'legal'; kind: LegalKind };

export default function App() {
  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <Root />
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { ready, acceptedTerms, theme, ui, t } = useApp();
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];
  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const pop = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  // Android back button walks back through the screens.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { pop(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, pop]);

  // drawascode://open#share=… links (and web links with #share=) open the diagram.
  const openUrl = useCallback(async (url: string | null | undefined) => {
    const enc = url ? shareFromHash(url.slice(url.indexOf('#'))) : undefined;
    if (!url || !url.includes('#') || !enc) return;
    try {
      const d = await decodeShare(enc);
      await saveDoc(d);
      setStack([{ name: 'home' }, { name: 'editor', id: d.id }]);
    } catch {
      Alert.alert(t('app.openLink'), t('app.invalidLink'));
    }
  }, [t]);
  const termsOk = acceptedTerms === LEGAL_VERSION;
  useEffect(() => {
    if (!ready || !termsOk) return;
    Linking.getInitialURL().then(openUrl).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => openUrl(e.url));
    return () => sub.remove();
  }, [ready, termsOk, openUrl]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: ui.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={ui.accent} /></View>;
  }

  let screen;
  if (route.name === 'legal') screen = <LegalScreen kind={route.kind} onBack={pop} />;
  else if (!termsOk) screen = <WelcomeScreen onOpenLegal={(kind) => push({ name: 'legal', kind })} />;
  else if (route.name === 'editor') screen = <EditorScreen key={route.id} id={route.id} onBack={pop} />;
  else screen = <HomeScreen onOpen={(id) => push({ name: 'editor', id })} onOpenLegal={(kind) => push({ name: 'legal', kind })} />;

  return (
    <View style={{ flex: 1, backgroundColor: ui.bg }}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {screen}
    </View>
  );
}
