import { memo, useMemo } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { MessageSquareText } from 'lucide-react';
import { useStore } from '../store/diagram';
import { PALETTES } from '../render/theme';
import { groupMarkup, nodeMarkup } from '../render/primitives';
import { useLocale } from '../store/locale';
import { computeGroupRects } from '../model/geometry';
import { resizeGroup, resizing } from '../store/actions';

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];

export const TechNode = memo(function TechNode({ id, selected }: NodeProps) {
  const node = useStore((s) => s.diagram.nodes.find((n) => n.id === id));
  const theme = useStore((s) => s.theme);
  const locale = useLocale((s) => s.locale);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const markup = useMemo(() => (node ? nodeMarkup(node, PALETTES[theme], { idPrefix: 'cv', selected }) : ''), [node, theme, selected, locale]);
  if (!node) return null;
  return (
    <div className="dac-node" style={{ width: node.w, height: node.h }} data-testid={`node-${id}`}>
      <svg width={node.w} height={node.h} className="dac-node-svg" dangerouslySetInnerHTML={{ __html: markup }} />
      {node.comment && (
        <span className="dac-node-comment" title={node.comment} data-testid={`node-comment-${id}`}>
          <MessageSquareText size={11} />
        </span>
      )}
      {/* Hidden centre handles that edges attach to; edge geometry is computed separately. */}
      <Handle id="c-s" type="source" position={Position.Right} className="dac-handle-hidden" isConnectable={false} />
      <Handle id="c-t" type="target" position={Position.Left} className="dac-handle-hidden" isConnectable={false} />
      {SIDES.map((p) => (
        <Handle key={p} id={`h-${p}`} type="source" position={p} className="dac-handle" />
      ))}
    </div>
  );
});

export const GroupNode = memo(function GroupNode({ id, selected }: NodeProps) {
  const diagram = useStore((s) => s.diagram);
  const theme = useStore((s) => s.theme);
  const group = diagram.groups.find((g) => g.id === id);
  const locale = useLocale((s) => s.locale);
  const rect = useMemo(() => computeGroupRects(diagram).get(id), [diagram, id]);
  const markup = useMemo(
    () => (group && rect ? groupMarkup(group, rect, PALETTES[theme], { selected }) : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [group, rect, theme, selected, locale],
  );
  if (!group || !rect) return null;
  return (
    <div className="dac-group" style={{ width: rect.w, height: rect.h }} data-testid={`group-${id}`}>
      <NodeResizer
        isVisible={selected}
        minWidth={160}
        minHeight={100}
        color="var(--accent)"
        handleClassName="dac-resize-handle"
        lineClassName="dac-resize-line"
        onResizeStart={() => { resizing.groupId = id; useStore.getState().checkpoint(); }}
        onResizeEnd={() => { resizing.groupId = undefined; }}
        onResize={(_e, p) => resizeGroup(id, { x: p.x, y: p.y, w: p.width, h: p.height })}
      />
      <svg width={rect.w} height={rect.h} dangerouslySetInnerHTML={{ __html: markup }} />
      {/* Only the header strip and border grab the pointer so edges inside stay clickable. */}
      <div className="dac-group-grip dac-group-header" />
      <div className="dac-group-grip dac-group-edge-l" />
      <div className="dac-group-grip dac-group-edge-r" />
      <div className="dac-group-grip dac-group-edge-b" />
    </div>
  );
});
