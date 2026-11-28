import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { getLocales } from 'expo-localization';
import { detectLocale, isLocale, setContentLocale, translate, type Locale, type MessageKey, type Vars } from '../../src/i18n';
import { PALETTES, type Palette, type ThemeName } from '../../src/render/theme';
import { getPref, setPref } from './storage';

/** App-wide settings: language, theme and terms acceptance (persisted on the device). */
export type ThemePref = 'system' | ThemeName;

interface AppState {
  ready: boolean;
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  themePref: ThemePref;
  setThemePref: (t: ThemePref) => void;
  theme: ThemeName;
  palette: Palette;
  ui: UiColors;
  acceptedTerms: string | null;
  acceptTerms: (version: string) => void;
}

export interface UiColors {
  bg: string; card: string; text: string; muted: string; border: string; accent: string; accentSoft: string; danger: string; input: string;
}

const UI: Record<ThemeName, UiColors> = {
  light: { bg: '#f6f7fb', card: '#ffffff', text: '#0f172a', muted: '#64748b', border: '#e2e8f0', accent: '#6366f1', accentSoft: '#eef2ff', danger: '#e11d48', input: '#f8fafc' },
  dark: { bg: '#0b0f19', card: '#131a2a', text: '#e2e8f0', muted: '#94a3b8', border: '#243049', accent: '#818cf8', accentSoft: '#1e2445', danger: '#fb7185', input: '#0f1626' },
};

const Ctx = createContext<AppState | null>(null);

function deviceLocale(): Locale {
  try {
    return detectLocale(getLocales().map((l) => l.languageCode ?? undefined));
  } catch {
    return 'en';
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);
  const [themePref, setThemePrefState] = useState<ThemePref>('system');
  const [acceptedTerms, setAccepted] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [lang, th, terms] = await Promise.all([getPref('lang'), getPref('theme'), getPref('terms')]);
      if (isLocale(lang)) setLocaleState(lang);
      if (th === 'light' || th === 'dark' || th === 'system') setThemePrefState(th);
      setAccepted(terms);
      setReady(true);
    })();
  }, []);

  // Shared renderers (node subtitles in the SVG) follow the app language.
  setContentLocale(locale);

  const setLocale = useCallback((l: Locale) => { setContentLocale(l); setLocaleState(l); setPref('lang', l); }, []);
  const setThemePref = useCallback((t: ThemePref) => { setThemePrefState(t); setPref('theme', t); }, []);
  const acceptTerms = useCallback((v: string) => { setAccepted(v); setPref('terms', v); }, []);
  const theme: ThemeName = themePref === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : themePref;
  const t = useCallback((key: MessageKey, vars?: Vars) => translate(locale, key, vars), [locale]);

  const value = useMemo<AppState>(() => ({
    ready, locale, setLocale, t, themePref, setThemePref, theme, palette: PALETTES[theme], ui: UI[theme], acceptedTerms, acceptTerms,
  }), [ready, locale, setLocale, t, themePref, setThemePref, theme, acceptedTerms, acceptTerms]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside provider');
  return v;
}
