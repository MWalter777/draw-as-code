import { ImageResponse } from 'next/og';

/** 1200×630 social preview shared by every opengraph-image route. */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = 'image/png';

export function ogImage({ title, kicker, footer }: { title: string; kicker: string; footer: string }) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg, #eef2ff 0%, #ffffff 55%, #f5f3ff 100%)', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#6366f1" /><circle cx="9" cy="16" r="4" fill="white" /><circle cx="23" cy="9" r="4" fill="white" /><circle cx="23" cy="23" r="4" fill="white" /><path d="M12 15l8-5M12 17l8 5" stroke="white" strokeWidth="2" /></svg>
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
