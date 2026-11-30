import { adsConfig } from '../../ads/config';

/**
 * /ads.txt: lists who may sell ads on this site. Google AdSense requires it before serving ads.
 * Generated from NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-… → pub-…); 404 when AdSense isn't configured.
 */
export const dynamic = 'force-static';

export function GET() {
  const cfg = adsConfig();
  if (cfg?.provider !== 'adsense') return new Response('Not found', { status: 404 });
  const pub = cfg.client.replace(/^ca-/, '');
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
