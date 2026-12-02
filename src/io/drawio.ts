import { inflateRaw } from 'pako';
import type { DEdge, DGroup, DNode, Diagram, EdgeStyle, GroupKind, NodeKind } from '../model/types';
import { NODE_H, NODE_W, uid } from '../model/types';
import { inferKind } from '../library/shapes';
import { uniqueId } from '../model/geometry';

export interface DrawioResult { diagram: Diagram; warnings: string[]; pages: string[] }

export function isDrawio(text: string): boolean {
  const head = text.slice(0, 500);
  return head.includes('<mxfile') || head.includes('<mxGraphModel');
}

/** Decode a compressed <diagram> payload: base64 → raw deflate → URI-encoded XML. */
export function decodeDiagramPayload(payload: string): string {
  const bin = atob(payload.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const inflated = inflateRaw(bytes, { to: 'string' });
  try {
    return decodeURIComponent(inflated);
  } catch {
    return inflated;
  }
}

function parseStyle(style: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const part of style.split(';')) {
    if (!part) continue;
    const i = part.indexOf('=');
    if (i < 0) m.set(part.trim(), '1');
    else m.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  return m;
}

function stripHtml(s: string): string {
  if (!s) return '';
  const withBreaks = s.replace(/<br\s*\/?>/gi, ' ').replace(/<\/(div|p)>/gi, ' ');
  const doc = new DOMParser().parseFromString(`<body>${withBreaks}</body>`, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

const SHAPE_HINTS: [RegExp, NodeKind][] = [
  [/\brhombus\b|\bdecision\b/, 'decision'],
  [/\bterminator\b/, 'start'],
  [/\bdata\b|parallelogram|manual_input/, 'io'],
  [/predefined_process/, 'call'],
  [/cylinder|datastore|database|rds|aurora|sql/, 'database'],
  [/dynamo|cosmos|mongo|documentdb|firestore|bigtable/, 'nosql'],
  [/elasticache|redis|memcache|cache/, 'cache'],
  [/lambda|function/, 'function'],
  [/elastic_load_balancing|load_balanc|application_load|network_load|\belb\b/, 'loadbalancer'],
  [/api_gateway|apigateway|api_management|endpoints/, 'gateway'],
  [/simple_storage|\bs3\b|bucket|blob|storage/, 'storage'],
  [/\bsqs\b|queue|service_bus/, 'queue'],
  [/\bsns\b|eventbridge|kinesis|event_hub|pubsub|msk|kafka|stream/, 'topic'],
  [/cloudfront|\bcdn\b|front_door/, 'cdn'],
  [/route_53|route53|\bdns\b/, 'dns'],
  [/waf|firewall|shield/, 'firewall'],
  [/cognito|iam|identity|active_directory|key_vault|auth/, 'auth'],
  [/cloudwatch|monitor|grafana|prometheus|insights/, 'monitoring'],
  [/elasticsearch|opensearch|search/, 'search'],
  [/\becs\b|fargate|container|docker|pod|kubernetes|eks|aks|gke/, 'container'],
  [/ec2|instance|virtual_machine|compute_engine|server/, 'server'],
  [/umlactor|\bactor/, 'actor'],
  [/\buser|users|person/, 'user'],
  [/mobile|phone|android|iphone/, 'mobile'],
  [/browser|client|desktop|laptop|web_app/, 'browser'],
];

function kindFromStyle(style: Map<string, string>, label: string): NodeKind {
  const resIcon = (style.get('resIcon') ?? '').toLowerCase();
  const shape = (style.get('shape') ?? style.get('prIcon') ?? '').toLowerCase();
  const head = [...style.keys()][0]?.toLowerCase() ?? '';
  const hay = `${resIcon} ${shape} ${head}`.replace(/mxgraph\.[a-z0-9]+\./g, ' ').replace(/[.]/g, '_');
  for (const [re, kind] of SHAPE_HINTS) if (re.test(hay)) return kind;
  return inferKind(label, 'box');
}

function groupKindFrom(style: Map<string, string>, label: string): GroupKind {
  const hay = `${style.get('grIcon') ?? ''} ${style.get('shape') ?? ''} ${label}`.toLowerCase();
  if (/vpc|vnet|network/.test(hay)) return 'vpc';
  if (/region/.test(hay)) return 'region';
  if (/availability|zone|\baz\b/.test(hay)) return 'zone';
  if (/subnet/.test(hay)) return 'subnet';
  if (/cluster|kubernetes|k8s|eks|aks|gke/.test(hay)) return 'cluster';
  if (/namespace/.test(hay)) return 'namespace';
  if (/auto ?scal/.test(hay)) return 'asg';
  return 'group';
}

interface Cell {
  id: string; value: string; style: Map<string, string>; vertex: boolean; edge: boolean; parent?: string; source?: string; target?: string;
  x: number; y: number; w: number; h: number; relative: boolean;
}

export function importDrawio(text: string, pageIndex = 0): DrawioResult {
  const warnings: string[] = [];
  const xml = new DOMParser().parseFromString(text, 'text/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('Invalid draw.io XML');
  let model: Element | null = null;
  const pages: string[] = [];
  const diagrams = Array.from(xml.getElementsByTagName('diagram'));
  if (diagrams.length) {
    diagrams.forEach((dg, i) => pages.push(dg.getAttribute('name') ?? `Page ${i + 1}`));
    const dg = diagrams[Math.min(pageIndex, diagrams.length - 1)];
    model = dg.getElementsByTagName('mxGraphModel')[0] ?? null;
    if (!model) {
      const payload = dg.textContent ?? '';
      if (!payload.trim()) throw new Error('Empty draw.io page');
      const inner = new DOMParser().parseFromString(decodeDiagramPayload(payload), 'text/xml');
      model = inner.getElementsByTagName('mxGraphModel')[0] ?? null;
    }
    if (diagrams.length > 1) warnings.push(`File has ${diagrams.length} pages; imported "${pages[pageIndex] ?? pages[0]}".`);
  } else {
    model = xml.getElementsByTagName('mxGraphModel')[0] ?? null;
  }
  if (!model) throw new Error('No mxGraphModel found');

  // Collect cells (including <object>/<UserObject> wrappers that carry the label).
  const cells = new Map<string, Cell>();
  const order: string[] = [];
  for (const el of Array.from(model.getElementsByTagName('mxCell'))) {
    const wrapper = el.parentElement && el.parentElement.tagName !== 'root' && el.parentElement.tagName !== 'mxGraphModel' ? el.parentElement : null;
    const id = wrapper?.getAttribute('id') ?? el.getAttribute('id');
    if (!id) continue;
    const geo = el.getElementsByTagName('mxGeometry')[0];
    const c: Cell = {
      id,
      value: stripHtml(wrapper?.getAttribute('label') ?? el.getAttribute('value') ?? ''),
      style: parseStyle(el.getAttribute('style') ?? ''),
      vertex: el.getAttribute('vertex') === '1',
      edge: el.getAttribute('edge') === '1',
      parent: el.getAttribute('parent') ?? undefined,
      source: el.getAttribute('source') ?? undefined,
      target: el.getAttribute('target') ?? undefined,
      x: Number(geo?.getAttribute('x') ?? 0), y: Number(geo?.getAttribute('y') ?? 0),
      w: Number(geo?.getAttribute('width') ?? 0), h: Number(geo?.getAttribute('height') ?? 0),
      relative: geo?.getAttribute('relative') === '1',
    };
    cells.set(id, c);
    order.push(id);
  }

  const vertices = order.map((id) => cells.get(id)!).filter((c) => c.vertex);
  const childCount = new Map<string, number>();
  for (const c of vertices) if (c.parent) childCount.set(c.parent, (childCount.get(c.parent) ?? 0) + 1);
  const isContainer = (c: Cell) =>
    c.style.get('container') === '1' || c.style.has('swimlane') || c.style.get('shape') === 'swimlane' ||
    /mxgraph\.(aws4|azure|gcp2?)\.group/.test(c.style.get('shape') ?? '') || c.style.has('group') || (childCount.get(c.id) ?? 0) > 0;
  // Edge labels are vertices parented to edges — skip them.
  const isEdgeLabel = (c: Cell) => !!c.parent && cells.get(c.parent)?.edge === true;

  const absPos = new Map<string, { x: number; y: number }>();
  const abs = (c: Cell): { x: number; y: number } => {
    const hit = absPos.get(c.id);
    if (hit) return hit;
    const p = c.parent ? cells.get(c.parent) : undefined;
    const base = p && p.vertex ? abs(p) : { x: 0, y: 0 };
    const r = { x: base.x + c.x, y: base.y + c.y };
    absPos.set(c.id, r);
    return r;
  };

  const d: Diagram = { version: 1, id: uid(), name: 'draw.io import', direction: 'LR', nodes: [], groups: [], edges: [], flows: [] };
  const taken = new Set<string>();
  const idMap = new Map<string, string>();
  const newId = (c: Cell, fallback: string) => {
    const id = uniqueId(c.value ? c.value.slice(0, 24) : fallback, taken);
    taken.add(id);
    idMap.set(c.id, id);
    return id;
  };

  for (const c of vertices) {
    if (isEdgeLabel(c) || !isContainer(c)) continue;
    const p = abs(c);
    const g: DGroup = { id: newId(c, 'group'), kind: groupKindFrom(c.style, c.value), label: c.value || 'Group', x: p.x, y: p.y, w: c.w, h: c.h };
    d.groups.push(g);
  }
  for (const g of d.groups) {
    const src = [...idMap.entries()].find(([, v]) => v === g.id)![0];
    const parent = cells.get(src)?.parent;
    const pg = parent ? idMap.get(parent) : undefined;
    if (pg && d.groups.some((x) => x.id === pg)) g.parentId = pg;
  }

  let textOnly = 0;
  for (const c of vertices) {
    if (isEdgeLabel(c) || isContainer(c)) continue;
    if (c.style.has('text') && !c.style.has('shape')) { textOnly++; continue; }
    const p = abs(c);
    const kind = kindFromStyle(c.style, c.value);
    const n: DNode = {
      id: newId(c, kind), kind, label: c.value || kind,
      // Keep the original centre, but use our standard card size.
      x: Math.round(p.x + c.w / 2 - NODE_W / 2), y: Math.round(p.y + c.h / 2 - NODE_H / 2), w: NODE_W, h: NODE_H,
    };
    const fill = c.style.get('fillColor');
    if (kind === 'box' && fill && /^#[0-9a-f]{3,8}$/i.test(fill) && fill.toLowerCase() !== '#ffffff') n.color = fill;
    const pg = c.parent ? idMap.get(c.parent) : undefined;
    if (pg && d.groups.some((g) => g.id === pg)) n.groupId = pg;
    d.nodes.push(n);
  }
  if (textOnly) warnings.push(`${textOnly} free-floating text label(s) were skipped.`);

  const nodeIds = new Set(d.nodes.map((n) => n.id));
  let skipped = 0;
  for (const id of order) {
    const c = cells.get(id)!;
    if (!c.edge) continue;
    const from = c.source ? idMap.get(c.source) : undefined;
    const to = c.target ? idMap.get(c.target) : undefined;
    if (!from || !to || !nodeIds.has(from) || !nodeIds.has(to)) { skipped++; continue; }
    const style: EdgeStyle = c.style.get('dashed') === '1' ? 'async' : Number(c.style.get('strokeWidth') ?? 1) >= 3 ? 'emphasis' : 'sync';
    const label = c.value || [...cells.values()].find((l) => l.parent === c.id && l.vertex && l.value)?.value;
    const eid = `${from}->${to}`;
    if (d.edges.some((e) => e.id === eid)) continue;
    const e: DEdge = { id: eid, from, to, style };
    if (label) e.label = label;
    d.edges.push(e);
  }
  if (skipped) warnings.push(`${skipped} edge(s) without two connected shapes were skipped.`);

  return { diagram: d, warnings, pages };
}
