import 'server-only';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export class AiError extends Error {
  constructor(message: string, public status = 500) { super(message); }
}

/**
 * Protections for the AI routes:
 * - the server's own API key is used only in development, unless AI_SERVER_KEY_PUBLIC=1;
 * - a small per-IP rate limit (AI_RATE_LIMIT requests per minute, default 10);
 * - custom provider URLs must be public http(s) hosts (private/loopback addresses are
 *   allowed only in development, so local models such as Ollama keep working).
 */

const isDev = () => process.env.NODE_ENV !== 'production';

export function serverKeyAllowed(): boolean {
  return isDev() || process.env.AI_SERVER_KEY_PUBLIC === '1';
}

const hits = new Map<string, number[]>();
export function rateLimit(req: Request): void {
  const limit = Number(process.env.AI_RATE_LIMIT ?? 10);
  if (!limit) return;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= limit) throw new AiError(`Too many AI requests. Limit is ${limit} per minute.`, 429);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
}

function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::') return true;
    if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    // Node normalises IPv4-mapped addresses to hex, e.g. ::ffff:a00:1 for 10.0.0.1.
    const hex = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hex) {
      const hi = parseInt(hex[1], 16), lo = parseInt(hex[2], 16);
      return isPrivateAddress(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return false;
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

/** Validate a user-supplied provider base URL before the server calls it. */
export async function checkBaseUrl(raw: string): Promise<string> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new AiError('Base URL is not a valid URL.', 400); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new AiError('Base URL must start with https://', 400);
  if (url.username || url.password) throw new AiError('Base URL must not contain credentials.', 400);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  let addresses: string[];
  try {
    addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  } catch {
    throw new AiError(`Cannot resolve ${host}.`, 400);
  }
  const internal = addresses.some(isPrivateAddress);
  if (internal && !isDev()) throw new AiError('Base URL points to a private network address, which is not allowed on this server.', 400);
  if (!internal && url.protocol !== 'https:') throw new AiError('Public provider URLs must use https://', 400);
  return url.toString().replace(/\/+$/, '');
}

/** Rejects oversized or malformed request bodies before any work is done. */
export async function readJsonBody<T>(req: Request, maxBytes = 200_000): Promise<T> {
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > maxBytes) throw new AiError('Request too large.', 413);
  const text = await req.text();
  if (text.length > maxBytes) throw new AiError('Request too large.', 413);
  let body: unknown;
  try { body = JSON.parse(text); } catch { throw new AiError('Invalid JSON body.', 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AiError('Invalid JSON body.', 400);
  return body as T;
}

/** Keeps free-text fields to a sane size (prompts, DSL). */
export function limitText(s: unknown, max: number, field: string): string | undefined {
  if (s === undefined || s === null || s === '') return undefined;
  if (typeof s !== 'string') throw new AiError(`Invalid ${field}.`, 400);
  if (s.length > max) throw new AiError(`${field} is too long (max ${max} characters).`, 400);
  return s;
}
