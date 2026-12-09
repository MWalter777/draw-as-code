import { describe, expect, it } from 'vitest';
import { emptyDiagram, isBlankDiagram } from '../src/model/types';

describe('blank diagrams (not saved when you switch away from a new one)', () => {
  it('a new diagram with nothing drawn is blank, whatever its name', () => {
    expect(isBlankDiagram(emptyDiagram())).toBe(true);
    expect(isBlankDiagram(emptyDiagram('Renamed'))).toBe(true);
  });
  it('anything drawn makes it worth saving', () => {
    const base = emptyDiagram();
    expect(isBlankDiagram({ ...base, nodes: [{} as never] })).toBe(false);
    expect(isBlankDiagram({ ...base, groups: [{} as never] })).toBe(false);
    expect(isBlankDiagram({ ...base, edges: [{} as never] })).toBe(false);
    expect(isBlankDiagram({ ...base, flows: [{} as never] })).toBe(false);
  });
  it('no content is not blank (nothing to decide)', () => {
    expect(isBlankDiagram(null)).toBe(false);
  });
});
