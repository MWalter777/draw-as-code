'use client';
import { memo, useMemo, type ReactNode } from 'react';
import { renderToSvg } from '../../render/svg';
import { sanitizeDiagram } from '../../cloud/sanitize';
import type { Diagram } from '../../model/types';

type Block = { kind: 'p'; lines: string[] } | { kind: 'ul' | 'ol'; items: string[] };

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

/** Splits plain text into paragraphs and lists: "- " lines are bullets, "1. " lines are numbered. */
export function textBlocks(text: string): Block[] {
  const out: Block[] = [];
  for (const chunk of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    for (const line of chunk.split('\n')) {
      const kind = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : 'p';
      const last = out[out.length - 1];
      if (kind === 'p') {
        if (!line.trim()) continue;
        if (last?.kind === 'p' && !(last as { fresh?: boolean }).fresh) last.lines.push(line);
        else out.push({ kind: 'p', lines: [line] });
      } else {
        const item = line.replace(kind === 'ul' ? BULLET : NUMBER, '');
        if (last?.kind === kind && !(last as { fresh?: boolean }).fresh) last.items.push(item);
        else out.push({ kind, items: [item] });
      }
    }
    // A blank line always starts a new block.
    const last = out[out.length - 1] as (Block & { fresh?: boolean }) | undefined;
    if (last) last.fresh = true;
  }
  return out.map((b) => { const { fresh: _f, ...rest } = b as Block & { fresh?: boolean }; return rest as Block; });
}

/** Read view of a section's text. */
export function RichText({ text }: { text: string }) {
  const blocks = useMemo(() => textBlocks(text), [text]);
  const nodes: ReactNode[] = blocks.map((b, i) => {
    if (b.kind === 'p') return <p key={i}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>;
    const items = b.items.map((it, j) => <li key={j}>{it}</li>);
    return b.kind === 'ul' ? <ul key={i}>{items}</ul> : <ol key={i}>{items}</ol>;
  });
  return <div className="rp-text">{nodes}</div>;
}

/** A diagram inside a report, drawn as a static picture. */
export const ReportDiagram = memo(function ReportDiagram({ diagram, sectionId }: { diagram: Diagram; sectionId: string }) {
  const svg = useMemo(() => {
    try {
      return renderToSvg(sanitizeDiagram(diagram), { padding: 24, idPrefix: `rp-${sectionId.replace(/[^\w-]/g, '')}` }).svg;
    } catch {
      return '';
    }
  }, [diagram, sectionId]);
  if (!svg) return null;
  return (
    <figure className="my-5 break-inside-avoid" data-testid="report-diagram">
      <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-h-[70vh] [&>svg]:max-w-full print:[&>svg]:max-h-none" role="img" aria-label={diagram.name} dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="mt-2 text-center text-[13px] text-slate-500">{diagram.name}</figcaption>
    </figure>
  );
});
