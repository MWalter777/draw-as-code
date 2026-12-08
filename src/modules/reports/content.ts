import type { ReportContent, ReportSection } from '../../contracts/dto';
import { sanitizeDiagram } from '../../cloud/sanitize';

/** Limits of a report's parts (characters); the whole report is also capped in bytes. */
export const REPORT_LIMITS = {
  title: 200, subtitle: 300, sections: 30, heading: 200, description: 1000, body: 20_000, footer: 1000,
} as const;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SECTION_ID = /^[A-Za-z0-9_-]{1,40}$/;

/**
 * Turns any JSON into a well-formed report: unknown fields dropped, texts cut to their limits,
 * diagrams sanitized like stored diagrams. Never throws, so old or foreign content still opens.
 */
export function sanitizeReportContent(v: unknown): ReportContent {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const raw = Array.isArray(o.sections) ? o.sections.slice(0, REPORT_LIMITS.sections) : [];
  const seen = new Set<string>();
  const sections: ReportSection[] = raw.map((s, i) => {
    const x = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    let id = typeof x.id === 'string' && SECTION_ID.test(x.id) ? x.id : `s${i + 1}`;
    if (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    const hasDiagram = !!x.diagram && typeof x.diagram === 'object';
    return {
      id,
      heading: str(x.heading, REPORT_LIMITS.heading),
      description: str(x.description, REPORT_LIMITS.description),
      body: str(x.body, REPORT_LIMITS.body),
      diagram: hasDiagram ? sanitizeDiagram(x.diagram) : null,
      diagramSourceId: hasDiagram && typeof x.diagramSourceId === 'string' && UUID.test(x.diagramSourceId) ? x.diagramSourceId.toLowerCase() : null,
    };
  });
  return { subtitle: str(o.subtitle, REPORT_LIMITS.subtitle), sections, footer: str(o.footer, REPORT_LIMITS.footer) };
}

/** Size as stored (compact UTF-8 JSON). */
export const reportBytes = (c: ReportContent) => new TextEncoder().encode(JSON.stringify(c)).length;
