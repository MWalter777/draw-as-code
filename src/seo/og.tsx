import { ImageResponse } from 'next/og';

/** 1200×630 social preview shared by every opengraph-image route. */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = 'image/png';

export function ogImage({ title, kicker, footer }: { title: string; kicker: string; footer: string }) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg, #eef2ff 0%, #ffffff 55%, #f5f3ff 100%)', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs><rect width="32" height="32" rx="8" fill="url(#g)" /><path d="M10 7c-2.4 0-3 1.2-3 3v3c0 1.6-.8 3-2.2 3 1.4 0 2.2 1.4 2.2 3v3c0 1.8.6 3 3 3" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><path d="M8.5 16h8" stroke="white" strokeWidth="2.4" strokeLinecap="round" /><path d="M14.5 13l3 3-3 3" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /><rect x="19.5" y="11" width="8" height="10" rx="2.2" fill="white" /><circle cx="12" cy="16" r="2.3" fill="#fde68a" /></svg>
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, color: '#0f172a' }}>draw<span style={{ color: '#6366f1' }}>-as-</span>code</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', fontSize: 28, fontWeight: 600, color: '#6366f1', textTransform: 'uppercase', letterSpacing: 2 }}>{kicker}</div>
          <div style={{ display: 'flex', fontSize: title.length > 48 ? 58 : 70, fontWeight: 800, color: '#0f172a', lineHeight: 1.1, letterSpacing: -1 }}>{title}</div>
        </div>
        <div style={{ display: 'flex', fontSize: 28, color: '#475569' }}>{footer}</div>
      </div>
    ),
    OG_SIZE,
  );
}
