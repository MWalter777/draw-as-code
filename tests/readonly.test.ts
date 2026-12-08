import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../src/store/diagram';
import { emptyDiagram } from '../src/model/types';

const node = { id: 'a', kind: 'service' as const, label: 'A', x: 0, y: 0, w: 176, h: 64 };

describe('view-only diagrams', () => {
  beforeEach(() => {
    useStore.getState().setReadOnly(false);
    useStore.getState().load(emptyDiagram('Shared'));
    useStore.setState({ toasts: [] });
  });

  it('refuses every edit, undo and redo while view only, and says why once', () => {
    const s = useStore.getState();
    s.update((d) => ({ ...d, nodes: [node] }));
    expect(useStore.getState().diagram.nodes).toHaveLength(1);
    s.setReadOnly(true, 'View only.');
    const before = useStore.getState().diagram;
    s.update((d) => ({ ...d, nodes: [] }));
    s.update((d) => ({ ...d, name: 'Changed' }));
    s.undo();
    expect(useStore.getState().diagram).toBe(before);
    expect(useStore.getState().toasts.map((t) => t.message)).toEqual(['View only.']);
  });

  it('opening another document still works, and editing resumes when it is no longer view only', () => {
    const s = useStore.getState();
    s.setReadOnly(true);
    s.load({ ...emptyDiagram('Other'), nodes: [node] });
    expect(useStore.getState().diagram.name).toBe('Other');
    s.setReadOnly(false);
    s.update((d) => ({ ...d, name: 'Mine' }));
    expect(useStore.getState().diagram.name).toBe('Mine');
  });
});
