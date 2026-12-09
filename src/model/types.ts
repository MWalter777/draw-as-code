// Canonical diagram model. Every view (canvas, DSL, exports, importers) adapts to this.

export type NodeKind =
  | 'browser' | 'mobile' | 'user'
  | 'dns' | 'cdn' | 'firewall' | 'loadbalancer' | 'gateway'
  | 'service' | 'function' | 'container' | 'worker' | 'server'
  | 'database' | 'nosql' | 'cache' | 'queue' | 'topic' | 'storage' | 'search'
  | 'monitoring' | 'auth' | 'kms' | 'certificate' | 'secret'
  | 'table' | 'file'
  | 'class' | 'interface' | 'object' | 'enum' | 'method' | 'record' | 'module' | 'package' | 'caller'
  | 'event' | 'state' | 'endpoint'
  | 'start' | 'end' | 'process' | 'decision' | 'loop' | 'io' | 'call'
  | 'variable' | 'array' | 'stack' | 'hashmap' | 'treenode' | 'vertex'
  | 'actor' | 'usecase'
  | 'startevent' | 'endevent' | 'timer' | 'msgevent' | 'task' | 'subprocess' | 'xor' | 'parallel' | 'dataobject' | 'entity' | 'datastore' | 'extentity' | 'image' | 'registry' | 'volume' | 'router' | 'switch' | 'workstation' | 'internet' | 'wifi' | 'vpn'
  | 'external' | 'box';

export type GroupKind = 'vpc' | 'region' | 'zone' | 'subnet' | 'cluster' | 'namespace' | 'asg' | 'system' | 'pool' | 'lane' | 'host' | 'group';

export type EdgeStyle = 'sync' | 'async' | 'emphasis';

export interface DNode {
  id: string;
  kind: NodeKind;
  label: string;
  groupId?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  /** User comment about this node: shown in a bubble while a flow reaches it, and in exports. */
  comment?: string;
  /** Field rows (ERD entities, tables, classes): "name type FLAGS", one per row. */
  fields?: string[];
}

export interface DGroup {
  id: string;
  kind: GroupKind;
  label: string;
  parentId?: string;
  /** Fallback rect used when the group has no members; with `sized`, the smallest box it shows. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The user resized it: the box above is kept (it still grows to fit its members). */
  sized?: boolean;
}

export interface DEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  style: EdgeStyle;
}

export interface FlowStep {
  from: string;
  to: string;
  label?: string;
  /** Travel time in ms. */
  duration?: number;
  /** Runs at the same time as the previous step. */
  parallel?: boolean;
  /** Waits this many ms after its moment starts before leaving (staggered starts). */
  delay?: number;
  /** Plain-language narration shown as a caption while this step plays. */
  note?: string;
}

export interface Flow {
  id: string;
  name: string;
  color: string;
  steps: FlowStep[];
}

export type Direction = 'LR' | 'TB';

export interface Diagram {
  version: 1;
  id: string;
  name: string;
  direction: Direction;
  nodes: DNode[];
  groups: DGroup[];
  edges: DEdge[];
  flows: Flow[];
}

export interface Rect { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }

export const NODE_W = 176;
export const NODE_H = 64;
/** Nodes with fields grow to fit them: a header plus one row per field. */
export const FIELD_HEADER = 44;
export const FIELD_ROW = 22;
export const FIELDS_W = 232;
export const fieldsHeight = (count: number) => FIELD_HEADER + count * FIELD_ROW + 8;
export const DEFAULT_STEP_MS = 1000;

export function emptyDiagram(name = 'Untitled diagram'): Diagram {
  return { version: 1, id: uid(), name, direction: 'LR', nodes: [], groups: [], edges: [], flows: [] };
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/** Nothing drawn yet: no nodes, groups, connections or flows (the name does not count). */
export function isBlankDiagram(d: Pick<Diagram, 'nodes' | 'groups' | 'edges' | 'flows'> | null | undefined): boolean {
  return !!d && !d.nodes.length && !d.groups.length && !d.edges.length && !d.flows.length;
}
