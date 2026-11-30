/**
 * The draw-as-code mark: a code brace whose arrow carries a data packet into a diagram box
 * ("code → diagram, and it moves"). Drawn white on a 32×32 grid so it sits on the purple
 * gradient square used everywhere; `src/app/icon.svg` and `src/seo/og.tsx` carry the same paths.
 */
export const LOGO_GLYPH = {
  brace: 'M10 7c-2.4 0-3 1.2-3 3v3c0 1.6-.8 3-2.2 3 1.4 0 2.2 1.4 2.2 3v3c0 1.8.6 3 3 3',
  shaft: 'M8.5 16h8',
  head: 'M14.5 13l3 3-3 3',
  box: { x: 19.5, y: 11, width: 8, height: 10, rx: 2.2 },
  packet: { cx: 12, cy: 16, r: 2.3, fill: '#fde68a' },
};

export function LogoMark({ size = 16 }: { size?: number }) {
  const g = LOGO_GLYPH;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <path d={g.brace} fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={g.shaft} stroke="white" strokeWidth="2.4" strokeLinecap="round" />
      <path d={g.head} fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect {...g.box} fill="white" />
      <circle {...g.packet} />
    </svg>
  );
}
