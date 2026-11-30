/**
 * The draw-as-code mark: a code brace whose arrow carries a data packet into a diagram box
 * ("code → diagram, and it moves"). White strokes on a 32×32 grid, drawn on the purple
 * gradient square. Platform-neutral: the web (`components/LogoMark.tsx`, `app/icon.svg`,
 * `seo/og.tsx`) and the mobile app draw the same paths.
 */
export const LOGO_GRADIENT = ['#6366f1', '#8b5cf6'] as const;

export const LOGO_GLYPH = {
  brace: 'M10 7c-2.4 0-3 1.2-3 3v3c0 1.6-.8 3-2.2 3 1.4 0 2.2 1.4 2.2 3v3c0 1.8.6 3 3 3',
  shaft: 'M8.5 16h8',
  head: 'M14.5 13l3 3-3 3',
  box: { x: 19.5, y: 11, width: 8, height: 10, rx: 2.2 },
  packet: { cx: 12, cy: 16, r: 2.3, fill: '#fde68a' },
};
