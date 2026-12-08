import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Inline markup of article text: `code`, **bold** and [text](href). Internal links (starting
 * with "/") use next/link; external ones open normally and are tracked as outbound clicks.
 */
const TOKEN = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

export function Rich({ text }: { text: string }): ReactNode {
  const parts = text.split(TOKEN).filter((p) => p !== '');
  return parts.map((p, i) => {
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i} className="lr-code">{p.slice(1, -1)}</code>;
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i} className="font-semibold text-slate-900"><Rich text={p.slice(2, -2)} /></strong>;
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (m) {
      const [, label, href] = m;
      return href.startsWith('/') || href.startsWith('#')
        ? <Link key={i} href={href} className="lr-link">{label}</Link>
        : <a key={i} href={href} className="lr-link" rel="noopener">{label}</a>;
    }
    return p;
  });
}
