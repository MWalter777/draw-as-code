import type { Diagram } from '../model/types';
import { uid } from '../model/types';
import { autoLayout } from '../model/layout';
import { importDrawio, isDrawio } from './drawio';
import { importMermaid, isMermaid } from './mermaid';
import { importNative, isNative } from './native';
import { parse } from '../dsl/parser';

export interface ImportResult { diagram: Diagram; warnings: string[]; format: string }

/** Detect the format of a dropped/opened file and convert it to a diagram. */
export async function importAny(text: string, filename = ''): Promise<ImportResult> {
  const name = filename.replace(/\.[^.]+$/, '').replace(/\.dac$/, '');
  if (isNative(text) || filename.endsWith('.dac.json')) {
    const d = importNative(text);
    return { diagram: { ...d, id: uid() }, warnings: [], format: 'draw-as-code' };
  }
  if (isDrawio(text) || /\.(drawio|dio)$/i.test(filename)) {
    const r = importDrawio(text);
    if (name) r.diagram.name = name;
    // draw.io positions are kept; only lay out if the file had no geometry.
    const flat = r.diagram.nodes.every((n) => n.x === r.diagram.nodes[0]?.x && n.y === r.diagram.nodes[0]?.y);
    const d = flat && r.diagram.nodes.length > 1 ? await autoLayout(r.diagram) : r.diagram;
    return { diagram: d, warnings: r.warnings, format: 'draw.io' };
  }
  if (isMermaid(text) || /\.(mmd|mermaid)$/i.test(filename)) {
    // Allow ```mermaid fenced blocks pasted from Markdown.
    const body = /```mermaid\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
    const r = importMermaid(body);
    if (name) r.diagram.name = name;
    return { diagram: await autoLayout(r.diagram), warnings: r.warnings, format: 'Mermaid' };
  }
  const r = parse(text);
  if (!r.hasErrors && r.diagram.nodes.length) {
    return { diagram: await autoLayout(r.diagram), warnings: [], format: 'draw-as-code DSL' };
  }
  throw new Error('Unrecognised file. Supported: .dac.json, .drawio/.xml, Mermaid (.mmd) and draw-as-code DSL (.dac).');
}
