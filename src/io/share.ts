import { deflateRaw, inflateRaw } from 'pako';
import { parse } from '../dsl/parser';
import { serialize } from '../dsl/serializer';
import { autoLayout } from '../model/layout';
import { uid, type Diagram } from '../model/types';

/**
 * Share links carry the whole diagram in the URL fragment (#share=...), so nothing is uploaded:
 * the fragment never reaches a server. Payload = DSL text + rounded node positions,
 * deflated and base64url-encoded.
 */

export const SHARE_PARAM = 'share';
interface Payload { v: 1; dsl: string; p: Record<string, [number, number]> }

const toB64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

export function encodeShare(d: Diagram): string {
  const payload: Payload = { v: 1, dsl: serialize(d), p: Object.fromEntries(d.nodes.map((n) => [n.id, [Math.round(n.x), Math.round(n.y)]])) };
  return toB64Url(deflateRaw(new TextEncoder().encode(JSON.stringify(payload))));
}

export function shareUrl(d: Diagram, base = `${location.origin}${location.pathname}`): string {
  return `${base}#${SHARE_PARAM}=${encodeShare(d)}`;
}

/** Read the share payload from a location hash ("#share=..."), or undefined when there is none. */
export function shareFromHash(hash: string): string | undefined {
  const m = hash.match(new RegExp(`[#&]${SHARE_PARAM}=([A-Za-z0-9_-]+)`));
  return m?.[1];
}

export async function decodeShare(encoded: string): Promise<Diagram> {
  let payload: Payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(inflateRaw(fromB64Url(encoded))));
  } catch {
    throw new Error('This share link is damaged or incomplete.');
  }
  if (payload?.v !== 1 || typeof payload.dsl !== 'string') throw new Error('Unsupported share link.');
  const r = parse(payload.dsl);
  if (r.hasErrors) throw new Error('The shared diagram has errors.');
  const d = { ...r.diagram, id: uid() };
  const pos = payload.p ?? {};
  const allPlaced = d.nodes.every((n) => Array.isArray(pos[n.id]));
  if (!allPlaced) return autoLayout(d);
  return { ...d, nodes: d.nodes.map((n) => ({ ...n, x: Number(pos[n.id][0]) || 0, y: Number(pos[n.id][1]) || 0 })) };
}
