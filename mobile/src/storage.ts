import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Diagram } from '../../src/model/types';

/**
 * Diagrams live only on this device (app-private storage; OS cloud backup is disabled
 * in app.json). One key per diagram plus a small index for the list screen.
 */
const INDEX = 'dac:index';
const DOC = (id: string) => `dac:doc:${id}`;

export interface DocMeta { id: string; name: string; nodes: number; flows: number; updatedAt: number }

async function readIndex(): Promise<DocMeta[]> {
  try {
    const raw = await AsyncStorage.getItem(INDEX);
    const list = raw ? (JSON.parse(raw) as DocMeta[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function listDocs(): Promise<DocMeta[]> {
  return (await readIndex()).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveDoc(d: Diagram): Promise<void> {
  await AsyncStorage.setItem(DOC(d.id), JSON.stringify(d));
  const meta: DocMeta = { id: d.id, name: d.name, nodes: d.nodes.length, flows: d.flows.length, updatedAt: Date.now() };
  const list = (await readIndex()).filter((m) => m.id !== d.id);
  await AsyncStorage.setItem(INDEX, JSON.stringify([meta, ...list]));
}

export async function loadDoc(id: string): Promise<Diagram | undefined> {
  try {
    const raw = await AsyncStorage.getItem(DOC(id));
    if (!raw) return undefined;
    const d = JSON.parse(raw) as Diagram;
    return d && Array.isArray(d.nodes) && Array.isArray(d.edges) ? d : undefined;
  } catch {
    return undefined;
  }
}

export async function deleteDoc(id: string): Promise<void> {
  await AsyncStorage.removeItem(DOC(id));
  await AsyncStorage.setItem(INDEX, JSON.stringify((await readIndex()).filter((m) => m.id !== id)));
}

export async function deleteAllDocs(): Promise<void> {
  const list = await readIndex();
  await AsyncStorage.multiRemove([...list.map((m) => DOC(m.id)), INDEX]);
}

/* ---- small preferences ---- */

export async function getPref(key: string): Promise<string | null> {
  try { return await AsyncStorage.getItem(`dac:pref:${key}`); } catch { return null; }
}
export async function setPref(key: string, value: string): Promise<void> {
  try { await AsyncStorage.setItem(`dac:pref:${key}`, value); } catch { /* ignore */ }
}
