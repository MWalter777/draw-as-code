import { useCallback, useEffect, useMemo, useRef } from 'react';
import { tr } from '../i18n';
import {
  Background, BackgroundVariant, ConnectionMode, Controls, MiniMap, ReactFlow, useReactFlow,
  type Edge, type EdgeChange, type Node, type NodeChange, type Connection,
} from '@xyflow/react';
import { useStore } from '../store/diagram';
import { addGroup, addNode, connect, moveGroup, resizing, recordCursorOf, recordEdgeStep, recordNodeClick, reparentAfterDrop, setNodePosition, setRecording, undoRecordStep } from '../store/actions';
import { useT } from '../store/locale';
import { CircleDot, Check, Undo2 } from 'lucide-react';
import { computeGroupRects, descendantGroupIds, descendantNodeIds, groupDepth } from '../model/geometry';
import { TechNode, GroupNode } from './nodes';
import { FloatingEdge } from './FloatingEdge';
import { FlowOverlay } from './FlowOverlay';
import { FollowCamera } from './FollowCamera';
import { isNarrow } from '../components/useNarrow';
import { setFollow, usePlayback } from '../store/playback';
import { PALETTES } from '../render/theme';
import { nodeColor } from '../library/shapes';
import type { GroupKind, NodeKind, Rect } from '../model/types';

const nodeTypes = { tech: TechNode, group: GroupNode };
const edgeTypes = { floating: FloatingEdge };
export const DND_MIME = 'application/x-dac-shape';

export function Canvas() {
  const diagram = useStore((s) => s.diagram);
  const selection = useStore((s) => s.selection);
  const theme = useStore((s) => s.theme);
  const recording = useStore((s) => s.recording);
  // While recording, the node the next step starts from (highlighted so the next click is obvious).
  const recAt = useStore((s) => (s.recording ? recordCursorOf(s) : undefined));
  const rf = useReactFlow();
  const dragging = useRef(false);
  const groupsAtDragStart = useRef<Map<string, Rect>>(undefined);
  const loadedAt = useStore((s) => (s.origin === 'load' ? s.revision : -1));

  // Fit the view after a document/template/import is loaded (wait two frames for nodes to mount).
  useEffect(() => {
    if (loadedAt < 0) return;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => rf.fitView({ padding: 0.12, duration: 350, maxZoom: 1.2 })); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [loadedAt, rf]);

  const nodes = useMemo<Node[]>(() => {
    const rects = computeGroupRects(diagram);
    const selG = new Set(selection.groups);
    const selN = new Set(selection.nodes);
    const groups = [...diagram.groups]
      .sort((a, b) => groupDepth(diagram, a.id) - groupDepth(diagram, b.id))
      .map<Node>((g, i) => {
        const r = rects.get(g.id)!;
        return {
          id: g.id, type: 'group', position: { x: r.x, y: r.y }, data: {}, width: r.w, height: r.h,
          selected: selG.has(g.id), zIndex: -100 + i, style: { pointerEvents: 'none' }, className: 'dac-rf-group',
        };
      });
    const techs = diagram.nodes.map<Node>((n) => ({
      id: n.id, type: 'tech', position: { x: n.x, y: n.y }, data: {}, width: n.w, height: n.h, selected: selN.has(n.id),
      ...(n.id === recAt ? { className: 'dac-rec-at' } : {}),
    }));
    return [...groups, ...techs];
  }, [diagram, selection, recAt]);

  const edges = useMemo<Edge[]>(() => {
    const sel = new Set(selection.edges);
    return diagram.edges.map((e) => ({
      id: e.id, source: e.from, target: e.to, sourceHandle: 'c-s', targetHandle: 'c-t', type: 'floating', selected: sel.has(e.id),
    }));
  }, [diagram.edges, selection.edges]);

  const groupIds = useMemo(() => new Set(diagram.groups.map((g) => g.id)), [diagram.groups]);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const d = useStore.getState().diagram;
    // If a group moves, its members move with it — ignore their own position changes in this batch.
    const movedGroups = changes.filter((c) => c.type === 'position' && c.position && groupIds.has(c.id)).map((c) => (c as { id: string }).id);
    const carried = new Set(movedGroups.flatMap((g) => descendantNodeIds(d, g)));
    // A resize handle on the left/top edge also reports a new position: that is a resize, not a move.
    const resized = new Set(changes.filter((c) => c.type === 'dimensions').map((c) => (c as { id: string }).id));
    for (const c of changes) {
      if (c.type === 'position' && c.position) {
        if (resized.has(c.id) || c.id === resizing.groupId) continue;
        // Only a real drag moves a group; resize handles also report positions.
        if (groupIds.has(c.id)) { if (c.dragging) moveGroup(c.id, c.position.x, c.position.y); }
        else if (!carried.has(c.id)) setNodePosition(c.id, c.position.x, c.position.y);
      }
    }
    const sel = changes.filter((c): c is Extract<NodeChange, { type: 'select' }> => c.type === 'select');
    if (sel.length) {
      const s = useStore.getState();
      const nodesSel = new Set(s.selection.nodes);
      const groupsSel = new Set(s.selection.groups);
      for (const c of sel) {
        const target = groupIds.has(c.id) ? groupsSel : nodesSel;
        if (c.selected) target.add(c.id); else target.delete(c.id);
      }
      s.select({ nodes: [...nodesSel], groups: [...groupsSel], edges: s.selection.edges });
    }
  }, [groupIds]);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const sel = changes.filter((c): c is Extract<EdgeChange, { type: 'select' }> => c.type === 'select');
    if (!sel.length) return;
    const s = useStore.getState();
    const edgesSel = new Set(s.selection.edges);
    for (const c of sel) { if (c.selected) edgesSel.add(c.id); else edgesSel.delete(c.id); }
    s.select({ nodes: s.selection.nodes, groups: s.selection.groups, edges: [...edgesSel] });
  }, []);

  const onConnect = useCallback((c: Connection) => {
    if (c.source && c.target && !groupIds.has(c.source) && !groupIds.has(c.target)) connect(c.source, c.target);
  }, [groupIds]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    if (e.dataTransfer.types.includes(DND_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    const raw = e.dataTransfer.getData(DND_MIME);
    if (!raw) return;
    e.preventDefault();
    const at = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const [type, kind] = raw.split(':');
    if (type === 'group') addGroup(kind as GroupKind, at);
    else addNode(kind as NodeKind, at);
  }, [rf]);

  const pal = PALETTES[theme];
  const readOnly = useStore((s) => s.readOnly);

  return (
    <div className={`dac-canvas relative h-full w-full ${recording ? 'dac-recording' : ''}`} onDragOver={onDragOver} onDrop={onDrop}>
      {recording && <RecordBar at={recAt} />}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStart={() => {
          if (!dragging.current) { dragging.current = true; useStore.getState().checkpoint(); }
          groupsAtDragStart.current = computeGroupRects(useStore.getState().diagram);
        }}
        onNodeDragStop={(_e, _n, dragged) => {
          dragging.current = false;
          const moved = dragged.filter((n) => n.type === 'tech').map((n) => n.id);
          // Groups being dragged along don't count as drop targets.
          const before = new Map(groupsAtDragStart.current);
          for (const n of dragged) if (n.type === 'group') { before.delete(n.id); for (const c of descendantGroupIds(useStore.getState().diagram, n.id)) before.delete(c); }
          reparentAfterDrop(moved, before);
          groupsAtDragStart.current = undefined;
        }}
        onEdgeClick={(e, edge) => {
          if (useStore.getState().recording) recordEdgeStep(edge.id, e.shiftKey);
        }}
        onNodeClick={(_e, n) => {
          if (useStore.getState().recording && n.type === 'tech') recordNodeClick(n.id);
        }}
        onNodeDoubleClick={(_e, n) => {
          useStore.getState().set({ rightTab: 'inspect', ...(isNarrow() ? { rightOpen: true } : {}) });
          setTimeout(() => window.dispatchEvent(new CustomEvent('dac:focus-label', { detail: n.id })), 30);
        }}
        onMoveStart={(e) => {
          // A user pan/zoom (it has an input event) takes the camera back from "follow".
          if (e && usePlayback.getState().follow) {
            setFollow(false);
            useStore.getState().toast(tr('toast.followStopped'), 'info');
          }
        }}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        edgesReconnectable={!readOnly}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={null}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Meta', 'Control']}
        snapToGrid
        snapGrid={[8, 8]}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        minZoom={0.1}
        maxZoom={2.5}
        proOptions={{ hideAttribution: true }}
        colorMode={theme}
        connectionLineStyle={{ stroke: pal.accent, strokeWidth: 2 }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color={pal.dot} bgColor={pal.bg} />
        <MiniMap
          pannable
          zoomable
          className="dac-minimap"
          position="top-right"
          style={{ width: 168, height: 108 }}
          nodeColor={(n) => {
            if (n.type === 'group') return 'transparent';
            const dn = useStore.getState().diagram.nodes.find((x) => x.id === n.id);
            return dn ? nodeColor(dn.kind, dn.color).c1 : '#999';
          }}
          nodeStrokeColor={(n) => (n.type === 'group' ? pal.edge : 'transparent')}
          nodeBorderRadius={6}
          maskColor={theme === 'dark' ? 'rgba(2,6,23,0.6)' : 'rgba(241,245,249,0.7)'}
        />
        <Controls showInteractive={false} position="bottom-left" />
        <FlowOverlay />
        <FollowCamera />
      </ReactFlow>
    </div>
  );
}

/** On-canvas recording guide: what to click next, Undo and Done. */
function RecordBar({ at }: { at?: string }) {
  const t = useT();
  const flow = useStore((s) => s.diagram.flows.find((f) => f.id === s.activeFlowId));
  const atLabel = useStore((s) => (at ? s.diagram.nodes.find((n) => n.id === at)?.label ?? at : undefined));
  const hasRecordFrom = useStore((s) => !!s.recordFrom);
  if (!flow) return null;
  const n = flow.steps.length;
  return (
    <div className="dac-recbar" data-testid="record-bar" role="status">
      <div className="flex min-w-0 items-start gap-2">
        <CircleDot size={14} className="mt-0.5 shrink-0 animate-pulse text-rose-500" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] font-semibold">
            {t('flows.recTitle', { name: flow.name })} <span className="font-normal text-[var(--muted)]">· {t('flows.recSteps', { n })}</span>
          </div>
          <div className="text-[12px] leading-4 text-[var(--muted)]" data-testid="record-hint">
            {atLabel ? t('flows.recNext', { name: atLabel }) : t('flows.recStart')}
          </div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button className="dac-btn" onClick={() => undoRecordStep()} disabled={!n && !hasRecordFrom} data-testid="record-undo">
          <Undo2 size={14} /> {t('flows.recUndo')}
        </button>
        <button className="dac-btn dac-btn-primary ml-auto" onClick={() => setRecording(false)} data-testid="record-done">
          <Check size={14} /> {t('flows.recDone')}
        </button>
      </div>
    </div>
  );
}
