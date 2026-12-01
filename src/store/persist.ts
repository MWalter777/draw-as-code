import { get, set, del } from 'idb-keyval';
import type { Diagram } from '../model/types';

export interface DocMeta { id: string; name: string; updatedAt: number; nodes: number }

const INDEX = 'dac:index';
const LAST = 'dac:last';
const docKey = (id: string) => `dac:doc:${id}`;

export async function listDocs(): Promise<DocMeta[]> {
  try {
    const idx = ((await get(INDEX)) as DocMeta[] | undefined) ?? [];
    return [...idx].sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function saveDoc(d: Diagram): Promise<void> {
  await set(docKey(d.id), d);
  const idx = ((await get(INDEX)) as DocMeta[] | undefined) ?? [];
  const meta: DocMeta = { id: d.id, name: d.name, updatedAt: Date.now(), nodes: d.nodes.length };
  await set(INDEX, [meta, ...idx.filter((m) => m.id !== d.id)]);
  await set(LAST, d.id);
}

export async function loadDoc(id: string): Promise<Diagram | undefined> {
  return (await get(docKey(id))) as Diagram | undefined;
}

export async function deleteDoc(id: string): Promise<void> {
  await deleteDocs([id]);
}

/** Deletes several saved diagrams for good (they live only in this browser). */
export async function deleteDocs(ids: string[]): Promise<void> {
  const gone = new Set(ids);
  await Promise.all(ids.map((id) => del(docKey(id))));
  const idx = ((await get(INDEX)) as DocMeta[] | undefined) ?? [];
  await set(INDEX, idx.filter((m) => !gone.has(m.id)));
}

export async function lastDocId(): Promise<string | undefined> {
  try {
    return (await get(LAST)) as string | undefined;
  } catch {
    return undefined;
  }
}
