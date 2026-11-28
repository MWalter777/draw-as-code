import { memo, useMemo, useState } from 'react';
import type { EdgeProps } from '@xyflow/react';
import { useStore } from '../store/diagram';
import { usePlayback } from '../store/playback';
import { PALETTES } from '../render/theme';
import { edgeMarkup } from '../render/primitives';
import { edgeGeomFor } from '../render/edgePath';
import type { Rect } from '../model/types';

/** Edge that ignores React Flow handle positions and uses our own shared geometry. */
export const FloatingEdge = memo(function FloatingEdge({ id, selected }: EdgeProps) {
  const diagram = useStore((s) => s.diagram);
  const theme = useStore((s) => s.theme);
  const ambient = useStore((s) => s.ambient);
  const playing = usePlayback((s) => s.playing || s.time > 0);
  const active = usePlayback((s) => s.activeEdges.has(id));
  const flowColor = useStore((s) => s.diagram.flows.find((f) => f.id === s.activeFlowId)?.color);
  const [hover, setHover] = useState(false);
  const edge = diagram.edges.find((e) => e.id === id);
  const from = edge && diagram.nodes.find((n) => n.id === edge.from);
  const to = edge && diagram.nodes.find((n) => n.id === edge.to);
  const geom = useMemo(() => {
    if (!edge || !from || !to) return undefined;
    const rects = new Map<string, Rect>([[from.id, from], [to.id, to]]);
    return edgeGeomFor(diagram, edge, rects);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edge, from, to, diagram.edges]);
  const markup = useMemo(
    () => (edge && geom ? edgeMarkup(edge, geom, PALETTES[theme], { selected, hover, ambient: ambient && !playing, active: active ? flowColor : undefined }) : ''),
    [edge, geom, theme, selected, hover, ambient, playing, active, flowColor],
  );
  if (!edge || !geom) return null;
  return (
    <g onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} data-testid={`edge-${id}`}>
      <g dangerouslySetInnerHTML={{ __html: markup }} />
      <path d={geom.d} fill="none" stroke="transparent" strokeWidth={18} className="react-flow__edge-interaction" />
    </g>
  );
});
