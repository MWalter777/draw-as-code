import { parse } from '../dsl/parser';
import { autoLayout } from '../model/layout';
import type { Diagram } from '../model/types';
import { TEMPLATES } from './templates';

export async function diagramFromDsl(dsl: string): Promise<Diagram> {
  const r = parse(dsl);
  return autoLayout(r.diagram);
}

export async function loadTemplate(id: string): Promise<Diagram> {
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t) throw new Error(`Unknown template ${id}`);
  return diagramFromDsl(t.dsl);
}
