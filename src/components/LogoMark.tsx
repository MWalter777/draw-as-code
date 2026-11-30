import { LOGO_GLYPH } from '../brand/logo';

export { LOGO_GLYPH };

/** The draw-as-code mark (see src/brand/logo.ts), white, for the purple gradient square. */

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
