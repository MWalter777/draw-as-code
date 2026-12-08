/**
 * Dependency rules of the modular monolith (see docs/architecture/future-nestjs-migration.md):
 * the application core and the API contracts must not depend on Next.js, React or Supabase,
 * so a NestJS backend (or a worker, or the mobile app) can reuse them unchanged.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}
const imports = (file: string) => [...readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)[^'"]*from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);

const FRAMEWORK = /^(next(\/|$)|react(\/|$)|react-dom|@supabase\/|server-only$)/;

describe('architecture', () => {
  for (const layer of ['src/modules', 'src/contracts']) {
    it(`${layer} does not import Next.js, React or Supabase`, () => {
      const bad = files(layer).flatMap((f) => imports(f).filter((i) => FRAMEWORK.test(i)).map((i) => `${f}: ${i}`));
      expect(bad).toEqual([]);
    });
    it(`${layer} does not import the presentation or infrastructure layers`, () => {
      const bad = files(layer).flatMap((f) => imports(f).filter((i) => /(^|\/)(server|infrastructure|app|components)\//.test(i) || i.startsWith('@/')).map((i) => `${f}: ${i}`));
      expect(bad).toEqual([]);
    });
  }

  it('cloud API routes contain no database access (they call use cases)', () => {
    const bad = files('src/app/api/cloud').filter((f) => /\.from\(|\.rpc\(|@supabase\//.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });

  it('only infrastructure and the server adapter import the Supabase SDK', () => {
    const allowed = /^src[\\/](infrastructure|server)[\\/]|^src[\\/]middleware\.ts$|^src[\\/]cloud[\\/](controller|session)\.ts$|^src[\\/]app[\\/]\(en\)[\\/](admin|p)[\\/]/;
    const bad = files('src').filter((f) => imports(f).some((i) => i.startsWith('@supabase/')) && !allowed.test(f));
    expect(bad).toEqual([]);
  });

  it('every admin page, action and route that uses the service role checks the admin first', () => {
    const users = files('src/app/(en)/admin').filter((f) => readFileSync(f, 'utf8').includes('supabaseService('));
    expect(users.length).toBeGreaterThanOrEqual(3);
    for (const f of users) expect(readFileSync(f, 'utf8'), f).toMatch(/await requireAdmin\(\)/);
  });

  it('the service role key is read only by server-only code', () => {
    const readers = files('src').filter((f) => readFileSync(f, 'utf8').includes('process.env.SUPABASE_SERVICE_ROLE_KEY'));
    expect(readers.length).toBeGreaterThan(0);
    for (const f of readers) expect(readFileSync(f, 'utf8')).toMatch(/import 'server-only'/);
  });
});
