export type ThemeName = 'light' | 'dark';

export interface Palette {
  bg: string;
  dot: string;
  nodeFill: string;
  nodeStroke: string;
  text: string;
  subtext: string;
  edge: string;
  edgeEmphasis: string;
  labelBg: string;
  labelStroke: string;
  labelText: string;
  accent: string;
  shadow: string;
  groupFillOpacity: number;
}

export const PALETTES: Record<ThemeName, Palette> = {
  light: {
    bg: '#f8fafc',
    dot: '#cbd5e1',
    nodeFill: '#ffffff',
    nodeStroke: '#e2e8f0',
    text: '#0f172a',
    subtext: '#64748b',
    edge: '#94a3b8',
    edgeEmphasis: '#6366f1',
    labelBg: '#ffffff',
    labelStroke: '#e2e8f0',
    labelText: '#475569',
    accent: '#6366f1',
    shadow: 'rgba(15,23,42,0.10)',
    groupFillOpacity: 0.05,
  },
  dark: {
    bg: '#0b1020',
    dot: '#1e293b',
    nodeFill: '#121a2e',
    nodeStroke: '#26324d',
    text: '#e2e8f0',
    subtext: '#8b9ab8',
    edge: '#475569',
    edgeEmphasis: '#818cf8',
    labelBg: '#121a2e',
    labelStroke: '#26324d',
    labelText: '#a5b4cf',
    accent: '#818cf8',
    shadow: 'rgba(0,0,0,0.45)',
    groupFillOpacity: 0.08,
  },
};

export const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
