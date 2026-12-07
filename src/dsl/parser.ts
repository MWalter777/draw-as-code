import type { DEdge, DGroup, DNode, Diagram, EdgeStyle, Flow, FlowStep } from '../model/types';
import { FIELDS_W, NODE_H, NODE_W, fieldsHeight, uid } from '../model/types';
import { inferKind, resolveGroupKind, resolveNodeKind } from '../library/shapes';

/*
  draw-as-code DSL — line based.

    title "Checkout platform"
    direction LR                       # or TB
    browser app "Web App"              # <kind> <id> ["label"] [color=#hex] [comment="..."]
    vpc prod "Production VPC" {        # <group-kind> <id> ["label"] {  ... }
      lb  edge "ALB"
      svc orders "Orders API"
    }
    app -> edge : HTTPS                # -> sync, ~> async, => emphasis; fan-out with commas
    edge -> orders, users
    flow "Place order" color=#22c55e { # animation script
      app -> edge "POST /orders"       # optional quoted label and duration (800ms / 1.5s)
      & edge -> users                  # '&' runs in parallel with the previous step
      users -> db "SELECT" note="Users service loads the profile"   # caption while it plays
      app <- edge "201 Created"        # '<-' travels right-to-left (a response)
      & edge -> logs delay=0.5s        # leaves 0.5 s after its moment starts
    }
*/

export type Severity = 'error' | 'warning';
export interface Diagnostic { from: number; to: number; message: string; severity: Severity }
export interface ParseResult { diagram: Diagram; diagnostics: Diagnostic[]; hasErrors: boolean }

type TokType = 'ident' | 'string' | 'arrow' | 'lbrace' | 'rbrace' | 'colon' | 'comma' | 'amp' | 'kv' | 'duration';
interface Tok { type: TokType; value: string; from: number; to: number; key?: string }

const ARROWS = ['->', '~>', '=>', '<-'];

function tokenizeLine(line: string, offset: number, diags: Diagnostic[]): { toks: Tok[]; rest?: { text: string; from: number } } {
  const toks: Tok[] = [];
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }
    if (ch === '#' || (ch === '/' && line[i + 1] === '/')) break; // comment
    const from = offset + i;
    if (ch === '"') {
      let j = i + 1, s = '';
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\' && j + 1 < line.length) { s += line[j + 1]; j += 2; } else { s += line[j]; j++; }
      }
      if (j >= line.length) diags.push({ from, to: offset + line.length, message: 'Unterminated string', severity: 'error' });
      toks.push({ type: 'string', value: s, from, to: offset + Math.min(j + 1, line.length) });
      i = j + 1;
      continue;
    }
    const two = line.slice(i, i + 2);
    if (ARROWS.includes(two)) { toks.push({ type: 'arrow', value: two, from, to: from + 2 }); i += 2; continue; }
    if (ch === '{') { toks.push({ type: 'lbrace', value: ch, from, to: from + 1 }); i++; continue; }
    if (ch === '}') { toks.push({ type: 'rbrace', value: ch, from, to: from + 1 }); i++; continue; }
    if (ch === ',') { toks.push({ type: 'comma', value: ch, from, to: from + 1 }); i++; continue; }
    if (ch === '&') { toks.push({ type: 'amp', value: ch, from, to: from + 1 }); i++; continue; }
    if (ch === ':') {
      toks.push({ type: 'colon', value: ch, from, to: from + 1 });
      // Everything after ':' is a free-text label (comments still stripped).
      const text = line.slice(i + 1);
      const lead = text.length - text.trimStart().length;
      let t = text.trimStart();
      if (t.startsWith('"')) {
        let j = 1, s = '';
        while (j < t.length && t[j] !== '"') {
          if (t[j] === '\\' && j + 1 < t.length) { s += t[j + 1]; j += 2; } else { s += t[j]; j++; }
        }
        t = s;
      } else {
        const c = t.search(/\s(#|\/\/)/);
        if (c >= 0) t = t.slice(0, c);
        t = t.trim();
      }
      return { toks, rest: { text: t, from: offset + i + 1 + lead } };
    }
    const m = /^([0-9]+(?:\.[0-9]+)?)(ms|s)\b/.exec(line.slice(i));
    if (m) {
      const ms = m[2] === 's' ? parseFloat(m[1]) * 1000 : parseFloat(m[1]);
      toks.push({ type: 'duration', value: String(Math.round(ms)), from, to: from + m[0].length });
      i += m[0].length;
      continue;
    }
    const kv = /^([A-Za-z_]+)=("(?:[^"\\]|\\.)*"|[^\s,{}]+)/.exec(line.slice(i));
    if (kv) {
      let v = kv[2];
      if (v.startsWith('"')) v = v.slice(1, -1).replace(/\\(.)/g, '$1');
      toks.push({ type: 'kv', key: kv[1].toLowerCase(), value: v, from, to: from + kv[0].length });
      i += kv[0].length;
      continue;
    }
    const id = /^[A-Za-z0-9_][A-Za-z0-9_.\-]*/.exec(line.slice(i));
    if (id) {
      // Don't swallow the '-' of an arrow: "a->b".
      let word = id[0];
      if (word.endsWith('-') && line[i + word.length] === '>') word = word.slice(0, -1);
      toks.push({ type: 'ident', value: word, from, to: from + word.length });
      i += word.length;
      continue;
    }
    diags.push({ from, to: from + 1, message: `Unexpected character '${ch}'`, severity: 'error' });
    i++;
  }
  return { toks };
}

interface Block { type: 'group' | 'flow' | 'fields'; id: string; openFrom: number }

export function parse(text: string): ParseResult {
  const diags: Diagnostic[] = [];
  const d: Diagram = { version: 1, id: uid(), name: 'Untitled diagram', direction: 'LR', nodes: [], groups: [], edges: [], flows: [] };
  const nodes = new Map<string, DNode>();
  const groups = new Map<string, DGroup>();
  const edgeKeys = new Map<string, DEdge>();
  const stack: Block[] = [];
  const pendingRefs: { id: string; from: number; to: number }[] = [];
  const pendingSteps: { step: FlowStep; from: number; to: number }[] = [];

  const err = (t: { from: number; to: number }, message: string, severity: Severity = 'error') =>
    diags.push({ from: t.from, to: t.to, message, severity });
  const currentGroup = () => [...stack].reverse().find((b) => b.type === 'group')?.id;
  const currentFlow = () => {
    const top = stack[stack.length - 1];
    return top?.type === 'flow' ? d.flows.find((f) => f.id === top.id) : undefined;
  };
  const taken = (id: string) => nodes.has(id) || groups.has(id);

  let offset = 0;
  const lines = text.split('\n');
  for (const line of lines) {
    const lineStart = offset;
    offset += line.length + 1;
    const top = stack[stack.length - 1];
    if (top?.type === 'fields') {
      const text = line.replace(/\s(#|\/\/).*$/, '').trim();
      if (text === '}') { stack.pop(); continue; }
      if (!text || text.startsWith('#') || text.startsWith('//')) continue;
      const owner = nodes.get(top.id);
      if (owner) {
        (owner.fields ??= []).push(text.replace(/\s+/g, ' '));
        owner.w = FIELDS_W;
        owner.h = fieldsHeight(owner.fields.length);
      }
      continue;
    }
    const { toks, rest } = tokenizeLine(line, lineStart, diags);
    if (toks.length === 0) continue;

    // Closing braces (possibly several on one line).
    if (toks.every((t) => t.type === 'rbrace')) {
      for (const t of toks) { if (!stack.pop()) err(t, "Unmatched '}'"); }
      continue;
    }

    const flow = currentFlow();
    if (flow) { parseStep(toks, rest, flow); continue; }

    const first = toks[0];
    if (first.type === 'ident' && first.value === 'title') {
      d.name = rest?.text ?? toks.slice(1).map((t) => t.value).join(' ');
      continue;
    }
    if (first.type === 'ident' && first.value === 'direction') {
      const v = toks[1]?.value?.toUpperCase();
      if (v === 'LR' || v === 'RL') d.direction = 'LR';
      else if (v === 'TB' || v === 'TD' || v === 'BT') d.direction = 'TB';
      else err(toks[1] ?? first, 'Direction must be LR or TB');
      continue;
    }
    if (first.type === 'ident' && first.value === 'flow') {
      parseFlowHeader(toks, rest);
      continue;
    }
    if (toks.some((t) => t.type === 'arrow')) { parseEdges(toks, rest); continue; }

    if (first.type === 'ident' && toks[1]?.type === 'ident') {
      const gk = resolveGroupKind(first.value);
      const nk = resolveNodeKind(first.value);
      const opens = toks[toks.length - 1].type === 'lbrace';
      if (gk && (opens || !nk)) { parseGroup(toks, gk); continue; }
      if (nk) { parseNode(toks, nk); continue; }
      err(first, `Unknown shape '${first.value}'. Try service, database, queue, lb, cache…`);
      continue;
    }
    err(first, 'Expected a declaration (e.g. "svc api \\"API\\""), an edge (a -> b) or a flow block');
  }
  for (const b of stack) err({ from: b.openFrom, to: b.openFrom + 1 }, `Missing '}' for ${b.type} '${b.id}'`);

  // Resolve implicit nodes referenced only by edges.
  for (const r of pendingRefs) {
    if (!taken(r.id)) {
      const n: DNode = { id: r.id, kind: inferKind(r.id.replace(/[_.-]/g, ' '), 'service'), label: r.id, x: 0, y: 0, w: NODE_W, h: NODE_H };
      nodes.set(n.id, n);
      d.nodes.push(n);
    } else if (groups.has(r.id) && !nodes.has(r.id)) {
      err(r, `'${r.id}' is a group; edges connect nodes`, 'error');
    }
  }
  for (const s of pendingSteps) {
    for (const id of [s.step.from, s.step.to]) {
      if (!nodes.has(id)) err(s, `Flow step references unknown node '${id}'`);
    }
    const st = s.step;
    if (nodes.has(st.from) && nodes.has(st.to) && !d.edges.some((e) => (e.from === st.from && e.to === st.to) || (e.from === st.to && e.to === st.from))) {
      err(s, `No edge between '${st.from}' and '${st.to}' — the packet will fly straight`, 'warning');
    }
  }

  return { diagram: d, diagnostics: diags, hasErrors: diags.some((x) => x.severity === 'error') };

  // ---- statement parsers -------------------------------------------------

  function parseNode(toks: Tok[], kind: DNode['kind']) {
    const idTok = toks[1];
    if (taken(idTok.value)) { err(idTok, `Duplicate id '${idTok.value}'`); return; }
    let label = idTok.value;
    let color: string | undefined;
    let comment: string | undefined;
    // "entity users "Users" {" opens a block of fields, one per line, closed by "}".
    const opensFields = toks[toks.length - 1].type === 'lbrace';
    for (const t of toks.slice(2, opensFields ? -1 : undefined)) {
      if (t.type === 'string') label = t.value;
      else if (t.type === 'kv' && t.key === 'color') color = t.value;
      else if (t.type === 'kv' && t.key === 'comment') comment = t.value.trim() || undefined;
      else err(t, `Unexpected '${t.value}' in node declaration`);
    }
    const n: DNode = { id: idTok.value, kind, label, x: 0, y: 0, w: NODE_W, h: NODE_H, groupId: currentGroup() };
    if (color) n.color = color;
    if (comment) n.comment = comment;
    if (!n.groupId) delete n.groupId;
    nodes.set(n.id, n);
    d.nodes.push(n);
    if (opensFields) stack.push({ type: 'fields', id: n.id, openFrom: toks[toks.length - 1].from });
  }

  function parseGroup(toks: Tok[], kind: DGroup['kind']) {
    const idTok = toks[1];
    if (toks[toks.length - 1].type !== 'lbrace') { err(toks[toks.length - 1], "Group declarations must end with '{'"); return; }
    if (taken(idTok.value)) { err(idTok, `Duplicate id '${idTok.value}'`); return; }
    let label = idTok.value;
    for (const t of toks.slice(2, -1)) {
      if (t.type === 'string') label = t.value;
      else err(t, `Unexpected '${t.value}' in group declaration`);
    }
    const g: DGroup = { id: idTok.value, kind, label, parentId: currentGroup(), x: 0, y: 0, w: 240, h: 140 };
    if (!g.parentId) delete g.parentId;
    groups.set(g.id, g);
    d.groups.push(g);
    stack.push({ type: 'group', id: g.id, openFrom: toks[toks.length - 1].from });
  }

  function parseFlowHeader(toks: Tok[], rest?: { text: string }) {
    let name = '';
    let color = '#22c55e';
    if (toks[toks.length - 1].type !== 'lbrace') { err(toks[toks.length - 1], "Flow declarations must end with '{'"); return; }
    for (const t of toks.slice(1, -1)) {
      if (t.type === 'string' || t.type === 'ident') name = name ? `${name} ${t.value}` : t.value;
      else if (t.type === 'kv' && t.key === 'color') color = t.value;
      else err(t, `Unexpected '${t.value}' in flow declaration`);
    }
    void rest;
    const f: Flow = { id: uid(), name: name || `Flow ${d.flows.length + 1}`, color, steps: [] };
    d.flows.push(f);
    stack.push({ type: 'flow', id: f.id, openFrom: toks[toks.length - 1].from });
  }

  /** Reads "a, b, c" starting at index i. */
  function readRefs(toks: Tok[], i: number): { ids: Tok[]; next: number } {
    const ids: Tok[] = [];
    while (i < toks.length) {
      const t = toks[i];
      if (t.type !== 'ident') break;
      ids.push(t);
      i++;
      if (toks[i]?.type === 'comma') i++;
      else break;
    }
    return { ids, next: i };
  }

  function parseEdges(toks: Tok[], rest?: { text: string; from: number }) {
    let { ids: left, next: i } = readRefs(toks, 0);
    if (left.length === 0) { err(toks[0], 'Edge must start with a node id'); return; }
    let label: string | undefined = rest?.text || undefined;
    const segments: { from: Tok[]; to: Tok[]; arrow: Tok }[] = [];
    while (i < toks.length && toks[i].type === 'arrow') {
      const arrow = toks[i];
      const r = readRefs(toks, i + 1);
      if (r.ids.length === 0) { err(arrow, 'Arrow must point to a node id'); return; }
      segments.push({ from: left, to: r.ids, arrow });
      left = r.ids;
      i = r.next;
    }
    for (; i < toks.length; i++) {
      const t = toks[i];
      if (t.type === 'string') label = t.value;
      else if (t.type !== 'colon') err(t, `Unexpected '${t.value}' in edge`);
    }
    for (const s of segments) {
      if (s.arrow.value === '<-') { err(s.arrow, "'<-' is only allowed inside flow blocks; write the edge as b -> a"); continue; }
      const style: EdgeStyle = s.arrow.value === '~>' ? 'async' : s.arrow.value === '=>' ? 'emphasis' : 'sync';
      for (const a of s.from) for (const b of s.to) {
        pendingRefs.push({ id: a.value, from: a.from, to: a.to }, { id: b.value, from: b.from, to: b.to });
        const key = `${a.value}->${b.value}`;
        const existing = edgeKeys.get(key);
        if (existing) { existing.style = style; if (label) existing.label = label; continue; }
        const e: DEdge = { id: key, from: a.value, to: b.value, style };
        if (label) e.label = label;
        edgeKeys.set(key, e);
        d.edges.push(e);
      }
    }
  }

  function parseStep(toks: Tok[], rest: { text: string; from: number } | undefined, flow: Flow) {
    let i = 0;
    let parallel = false;
    if (toks[0].type === 'amp') { parallel = true; i = 1; }
    let { ids: left, next } = readRefs(toks, i);
    i = next;
    if (left.length === 0) { err(toks[i] ?? toks[0], 'Flow step must start with a node id'); return; }
    let label: string | undefined = rest?.text || undefined;
    let duration: number | undefined;
    let note: string | undefined;
    let delay: number | undefined;
    const segs: { from: Tok[]; to: Tok[]; back: boolean; arrow: Tok }[] = [];
    while (i < toks.length && toks[i].type === 'arrow') {
      const arrow = toks[i];
      const r = readRefs(toks, i + 1);
      if (r.ids.length === 0) { err(arrow, 'Arrow must point to a node id'); return; }
      segs.push({ from: left, to: r.ids, back: arrow.value === '<-', arrow });
      left = r.ids;
      i = r.next;
    }
    if (segs.length === 0) { err(toks[0], 'Flow steps look like: a -> b "label"'); return; }
    for (; i < toks.length; i++) {
      const t = toks[i];
      if (t.type === 'string') label = t.value;
      else if (t.type === 'duration') duration = Number(t.value);
      else if (t.type === 'kv' && t.key === 'note') note = t.value.trim() || undefined;
      else if (t.type === 'kv' && t.key === 'delay') {
        const m = /^([0-9]+(?:\.[0-9]+)?)(ms|s)$/.exec(t.value.trim());
        if (m) delay = Math.round(m[2] === 's' ? parseFloat(m[1]) * 1000 : parseFloat(m[1])) || undefined;
        else err(t, 'delay looks like delay=500ms or delay=0.5s');
      }
      else if (t.type !== 'colon') err(t, `Unexpected '${t.value}' in flow step`);
    }
    segs.forEach((s, si) => {
      let first = true;
      for (const a of s.from) for (const b of s.to) {
        const step: FlowStep = s.back ? { from: b.value, to: a.value } : { from: a.value, to: b.value };
        if (label) step.label = label;
        if (duration) step.duration = duration;
        if (delay) step.delay = delay;
        if (note && first && si === 0) step.note = note; // narrate once per line
        // Fan-out on one line runs in parallel; chained segments run sequentially.
        if ((si === 0 && first && parallel) || !first) step.parallel = true;
        first = false;
        flow.steps.push(step);
        pendingSteps.push({ step, from: a.from, to: b.to });
      }
    });
  }
}
