import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { bucket, trackEvent, trackOnce } from './events';

/**
 * Editor analytics, derived from state changes so components stay untouched. Only counts, kinds
 * and ids of built-in things (templates, shape kinds, formats) are sent: never labels, comments,
 * code or diagram names.
 *
 * Changes typed in the code panel are not counted node by node (half-typed words would create
 * and delete nodes on every keystroke); they count as one code_edited per diagram and tab session.
 */
export function installStudioTracking(): () => void {
  const unsubDiagram = useStore.subscribe((s, prev) => {
    // Panels and tabs.
    if (s.leftTab !== prev.leftTab) trackEvent('editor_tab_selected', { tab: s.leftTab, section: 'library' });
    if (s.rightTab !== prev.rightTab) trackEvent('editor_tab_selected', { tab: s.rightTab, section: 'details' });
    if (s.codeOpen !== prev.codeOpen) trackEvent('editor_mode_changed', { mode: s.codeOpen ? 'canvas_and_code' : 'canvas_only' });
    if (s.theme !== prev.theme) trackEvent('theme_changed', { theme: s.theme });
    if (s.aiOpen && !prev.aiOpen) trackEvent('ai_generator_opened');
    if (s.exportOpen && !prev.exportOpen) trackEvent('export_dialog_opened');
    if (s.repoOpen && !prev.repoOpen) trackEvent('repo_import_opened');
    if (s.paletteOpen && !prev.paletteOpen) trackEvent('command_palette_opened');
    if (s.recording && !prev.recording) trackEvent('flow_recording_started');
    if (s.tourStep !== undefined && prev.tourStep === undefined) trackEvent('tutorial_opened', { feature: 'guided_tour' });
    if (s.tourStep === undefined && prev.tourStep !== undefined) trackEvent('tutorial_closed', { feature: 'guided_tour', step: prev.tourStep + 1 });
    if (s.past.length < prev.past.length && s.future.length > prev.future.length) trackOnce(`undo:${s.diagram.id}`, 'undo_used');

    // Diagram content (not on loads: a template or an import is its own event).
    if (s.diagram === prev.diagram || s.origin === 'load' || s.diagram.id !== prev.diagram.id) return;
    const d = s.diagram, p = prev.diagram;
    trackOnce(`edited:${d.id}`, 'diagram_edited', { origin: s.origin });
    if (s.origin === 'code') { trackOnce(`code:${d.id}`, 'code_edited'); return; }
    const before = new Set(p.nodes.map((n) => n.id));
    const now = new Set(d.nodes.map((n) => n.id));
    for (const n of d.nodes) if (!before.has(n.id)) trackEvent('diagram_node_added', { node_kind: n.kind, origin: s.origin, node_count: bucket(d.nodes.length) });
    const removed = p.nodes.filter((n) => !now.has(n.id)).length;
    if (removed) trackEvent('diagram_node_removed', { count: removed, origin: s.origin });
    const edgesBefore = new Set(p.edges.map((e) => e.id));
    const edgesNow = new Set(d.edges.map((e) => e.id));
    for (const e of d.edges) if (!edgesBefore.has(e.id)) trackEvent('diagram_edge_added', { edge_style: e.style, origin: s.origin, edge_count: bucket(d.edges.length) });
    const edgesRemoved = p.edges.filter((e) => !edgesNow.has(e.id)).length;
    if (edgesRemoved) trackEvent('diagram_edge_removed', { count: edgesRemoved, origin: s.origin });
    const groupsBefore = new Set(p.groups.map((g) => g.id));
    for (const g of d.groups) if (!groupsBefore.has(g.id)) trackEvent('diagram_group_added', { node_kind: g.kind });
    if (d.flows.length > p.flows.length) trackEvent('flow_created', { flow_count: d.flows.length });
    const stepsBefore = p.flows.reduce((a, f) => a + f.steps.length, 0);
    const stepsNow = d.flows.reduce((a, f) => a + f.steps.length, 0);
    if (stepsNow > stepsBefore) trackEvent('flow_step_added', { step_count: bucket(stepsNow), origin: s.origin });
  });

  // Playing a flow: once per flow and tab session, with its size and settings.
  const unsubPlay = usePlayback.subscribe((pb, prev) => {
    if (!pb.playing || prev.playing) return;
    const s = useStore.getState();
    const flow = s.diagram.flows.find((f) => f.id === s.activeFlowId);
    if (!flow) return;
    trackOnce(`play:${s.diagram.id}:${flow.id}`, 'diagram_animated', {
      step_count: bucket(flow.steps.length), node_count: bucket(s.diagram.nodes.length),
      speed: pb.speed, follow: pb.follow, status: flow.steps.some((x) => x.parallel) ? 'has_parallel' : 'sequential',
    });
  });

  return () => { unsubDiagram(); unsubPlay(); };
}

/** Counts for the diagram that was just opened (bucketed). */
export function diagramSize() {
  const d = useStore.getState().diagram;
  return { node_count: bucket(d.nodes.length), edge_count: bucket(d.edges.length), flow_count: d.flows.length };
}
