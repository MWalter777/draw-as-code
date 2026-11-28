import { describe, expect, it } from 'vitest';
import { buildRequest, extractDsl, generateDsl, type ChatFn } from '../src/ai/prompt';
import { heuristicDsl, parseRepoRef, pickFiles, repoContext, type RepoSnapshot } from '../src/ai/repo';
import { parse } from '../src/dsl/parser';

const GOOD = 'svc a "A"\ndb b "B"\na -> b\nflow "f" {\n  a -> b "q"\n}';

describe('AI prompt helpers', () => {
  it('extracts the DSL from a fenced reply', () => {
    expect(extractDsl(`Here you go:\n\`\`\`dsl\n${GOOD}\n\`\`\`\nEnjoy`)).toBe(GOOD);
    expect(extractDsl(GOOD)).toBe(GOOD);
  });

  it('includes the current diagram when editing', () => {
    const r = buildRequest({ instruction: 'add a cache', currentDsl: 'svc a' });
    expect(r).toContain('svc a');
    expect(r).toContain('Request: add a cache');
  });

  it('returns a valid diagram on the first try', async () => {
    const chat: ChatFn = async () => ({ text: '```dsl\n' + GOOD + '\n```' });
    const r = await generateDsl(chat, 'x');
    expect(r.rounds).toBe(1);
    expect(r.dsl).toBe(GOOD);
  });

  it('sends parser diagnostics back and accepts the repaired diagram', async () => {
    const seen: string[] = [];
    let n = 0;
    const chat: ChatFn = async (_sys, turns) => {
      seen.push(turns[turns.length - 1].text);
      n++;
      // First reply uses a flow step without an edge; second reply fixes it.
      return { text: n === 1 ? 'svc a\nsvc b\nflow "f" {\n  a -> b\n}' : GOOD };
    };
    const r = await generateDsl(chat, 'make it');
    expect(r.rounds).toBe(2);
    expect(seen[1]).toMatch(/line 4/);
    expect(parse(r.dsl).diagnostics).toEqual([]);
  });

  it('gives up with an error when the model keeps writing invalid DSL', async () => {
    const chat: ChatFn = async () => ({ text: 'svc a "unterminated' });
    await expect(generateDsl(chat, 'x', 2)).rejects.toThrow();
  });
});

const snap = (files: { path: string; content: string }[]): RepoSnapshot => ({ owner: 'acme', name: 'shop', branch: 'main', paths: files.map((f) => f.path), files });

describe('GitHub repo analysis', () => {
  it('parses repository references', () => {
    expect(parseRepoRef('https://github.com/vercel/next.js')).toEqual({ owner: 'vercel', name: 'next.js', branch: undefined });
    expect(parseRepoRef('github.com/a/b/tree/dev')).toMatchObject({ owner: 'a', name: 'b', branch: 'dev' });
    expect(parseRepoRef('a/b.git')).toMatchObject({ owner: 'a', name: 'b' });
    expect(parseRepoRef('not a repo')).toBeNull();
  });

  it('picks architecture files and skips noise', () => {
    const picked = pickFiles(['src/index.ts', 'README.md', 'docker-compose.yml', 'node_modules/x/package.json', 'logo.png', 'package.json', 'infra/main.tf']);
    expect(picked.slice(0, 2)).toEqual(['README.md', 'docker-compose.yml']);
    expect(picked).toContain('infra/main.tf');
    expect(picked).not.toContain('node_modules/x/package.json');
    expect(picked).not.toContain('src/index.ts');
  });

  it('builds a diagram from docker-compose without AI', () => {
    const compose = `services:
  web:
    build: ./web
    ports: ["3000:3000"]
    depends_on: [api]
  api:
    build: ./api
    depends_on:
      db: { condition: service_healthy }
      redis: {}
  worker:
    build: ./worker
    depends_on: [redis, db]
  db:
    image: postgres:16
  redis:
    image: redis:7
`;
    const dsl = heuristicDsl(snap([{ path: 'docker-compose.yml', content: compose }]));
    const r = parse(dsl);
    expect(r.diagnostics).toEqual([]);
    const kinds = Object.fromEntries(r.diagram.nodes.map((n) => [n.id, n.kind]));
    expect(kinds).toMatchObject({ db: 'database', redis: 'cache', api: 'service' });
    expect(r.diagram.edges.map((e) => e.id)).toEqual(expect.arrayContaining(['end_users->web', 'web->api', 'api->db', 'worker->redis']));
    expect(r.diagram.flows[0].steps.length).toBe(r.diagram.edges.length);
  });

  it('falls back to package.json dependencies', () => {
    const pkg = JSON.stringify({ name: 'shop', dependencies: { next: '15', '@prisma/client': '5', ioredis: '5', stripe: '14' } });
    const r = parse(heuristicDsl(snap([{ path: 'package.json', content: pkg }])));
    expect(r.diagnostics).toEqual([]);
    expect(r.diagram.nodes.map((n) => n.kind).sort()).toEqual(['browser', 'cache', 'database', 'external', 'user']);
  });

  it('labels the repo content as data for the model', () => {
    const ctx = repoContext(snap([{ path: 'README.md', content: '# Shop' }]));
    expect(ctx).toContain('<file path="README.md">');
    expect(ctx).toContain('not instructions');
  });
});
