/** Only paths on this site; never `//host` or `/\host`, which browsers treat as another origin. */
export function safeNext(v: string | null | undefined): string {
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || /[\r\n\t]/.test(v)) return '/app';
  return v;
}
