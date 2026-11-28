import { useCallback, useEffect, useMemo, useRef } from 'react';
import { tr } from '../i18n';
import {
  Background, BackgroundVariant, ConnectionMode, Controls, MiniMap, ReactFlow, useReactFlow,
  type Edge, type EdgeChange, type Node, type NodeChange, type Connection,
} from '@xyflow/react';
import { useStore } from '../store/diagram';
import { addGroup, addNode, connect, moveGroup, recordEdgeStep, reparentAfterDrop, setNodePosition } from '../store/actions';
import { computeGroupRects, descendantNodeIds, groupDepth } from '../model/geometry';
import { TechNode, GroupNode } from './nodes';
import { FloatingEdge } from './FloatingEdge';
import { FlowOverlay } from './FlowOverlay';
import { FollowCamera } from './FollowCamera';
import { isNarrow } from '../components/useNarrow';
import { setFollow, usePlayback } from '../store/playback';
import { PALETTES } from '../render/theme';
import { nodeColor } from '../library/shapes';
import type { GroupKind, NodeKind } from '../model/types';

const nodeTypes = { tech: TechNode, group: GroupNode };
const edgeTypes = { floating: FloatingEdge };
export const DND_MIME = 'application/x-dac-shape';

export function Canvas() {
  const diagram = useStore((s) => s.diagram);
  const selection = useStore((s) => s.selection);
  const theme = useStore((s) => s.theme);
  const recording = useStore((s) => s.recording);
  const rf = useReactFlow();
  const dragging = useRef(false);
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
    }));
    return [...groups, ...techs];
  }, [diagram, selection]);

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
    for (const c of changes) {
      if (c.type === 'position' && c.position) {
        if (groupIds.has(c.id)) moveGroup(c.id, c.position.x, c.position.y);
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

  return (
    <div className={`dac-canvas h-full w-full ${recording ? 'dac-recording' : ''}`} onDragOver={onDragOver} onDrop={onDrop}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStart={() => { if (!dragging.current) { dragging.current = true; useStore.getState().checkpoint(); } }}
        onNodeDragStop={(_e, _n, dragged) => {
          dragging.current = false;
          reparentAfterDrop(dragged.filter((n) => n.type === 'tech').map((n) => n.id));
        }}
        onEdgeClick={(e, edge) => {
          if (useStore.getState().recording) recordEdgeStep(edge.id, e.shiftKey, e.altKey);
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
