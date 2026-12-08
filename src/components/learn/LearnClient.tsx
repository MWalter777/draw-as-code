'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { bucket, trackEvent, trackOnce } from '../../analytics/events';
import { fold, type SearchEntry } from '../../learn';

/** Thin bar at the top of the window showing how far the reader is through the article body. */
export function ReadingProgress({ slug, category }: { slug: string; category: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    trackOnce(`learn:view:${slug}`, 'article_viewed', { article_slug: slug, category });
    const body = document.querySelector<HTMLElement>('[data-article-body]');
    if (!body) return;
    const sent = new Set<number>();
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = body.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      const p = total <= 0 ? 1 : Math.min(1, Math.max(0, -r.top / total));
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      for (const mark of [25, 50, 75, 100]) {
        if (p * 100 >= mark && !sent.has(mark)) {
          sent.add(mark);
          trackOnce(`learn:depth:${slug}:${mark}`, 'article_scroll_depth', { article_slug: slug, category, percent_scrolled: mark });
        }
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [slug, category]);
  return <div className="lr-progress" aria-hidden><div ref={bar} className="lr-progress-bar" /></div>;
}

/** Highlights the table-of-contents entry of the section being read. */
export function TocSpy({ ids }: { ids: string[] }) {
  useEffect(() => {
    const links = new Map(ids.map((id) => [id, document.querySelector<HTMLElement>(`[data-toc="${id}"]`)]));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        for (const [id, el] of links) el?.toggleAttribute('data-active', id === e.target.id);
      }
    }, { rootMargin: '-15% 0px -70% 0px' });
    for (const id of ids) { const s = document.getElementById(id); if (s) io.observe(s); }
    return () => io.disconnect();
  }, [ids]);
  return null;
}

export function HubViewed({ count }: { count: number }) {
  useEffect(() => { trackOnce('learn:hub', 'learn_hub_viewed', { count: bucket(count) }); }, [count]);
  return null;
}

/**
 * Client-side search over titles, summaries, tags and headings. The query text never leaves the
 * browser: analytics only receives that a search happened and a bucket of the result count.
 */
type SearchText = { label: string; placeholder: string; results: string; none: string };

export function HubSearch({ entries, categories, text }: { entries: SearchEntry[]; categories: Record<string, string>; text: SearchText }) {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return entries.filter((e) => words.every((w) => e.text.includes(w)));
  }, [q, entries]);

  useEffect(() => {
    if (!q.trim()) return;
    const id = window.setTimeout(() => trackEvent('article_search_used', { count: bucket(results.length), status: results.length ? 'results' : 'no_results' }), 900);
    return () => clearTimeout(id);
  }, [q, results.length]);

  return (
    <div className="relative">
      <label htmlFor="learn-search" className="sr-only">{text.label}</label>
      <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
        <Search size={17} className="text-slate-400" aria-hidden />
        <input
          id="learn-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={text.placeholder}
          className="w-full bg-transparent text-[15px] outline-none placeholder:text-slate-400"
          autoComplete="off"
          data-testid="learn-search"
        />
      </div>
      {q.trim() && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-2" role="region" aria-live="polite" aria-label={text.results} data-testid="learn-search-results">
          {results.length === 0 ? (
            <p className="px-3 py-2 text-[14px] text-slate-500">{text.none}</p>
          ) : (
            <ul>
              {results.map((r) => (
                <li key={r.slug}>
                  <Link href={r.href} className="block rounded-lg px-3 py-2 hover:bg-slate-50" data-track="related_article_clicked" data-track-id={`search_${r.slug}`} data-track-cta-location="hub_search">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">{categories[r.category] ?? r.category}</span>
                    <span className="block font-semibold text-slate-900">{r.title}</span>
                    <span className="block text-[13.5px] text-slate-600">{r.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
