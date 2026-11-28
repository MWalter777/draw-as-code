import { describe, expect, it } from 'vitest';
import { buildRequest, extractDsl, generateDsl, type ChatFn } from '../src/ai/prompt';
import { heuristicDsl, parseRepoRef, pickFiles, repoContext, type RepoSnapshot } from '../src/ai/repo';
import { parse } from '../src/dsl/parser';
import { inferKind } from '../src/library/shapes';
import { checkBaseUrl, rateLimit } from '../src/ai/guard';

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
    expect(parseRepoRef('https://github.com/vercel/next.js')).toEqual({ owner: 'vercel', name: 'next.js' });
    expect(parseRepoRef('github.com/a/b/tree/dev')).toMatchObject({ owner: 'a', name: 'b', refPath: 'dev', blob: false });
    expect(parseRepoRef('https://github.com/a/b/tree/feature/x/services/api?tab=readme')).toMatchObject({ refPath: 'feature/x/services/api' });
    expect(parseRepoRef('https://github.com/a/b/blob/main/docker-compose.yml')).toMatchObject({ refPath: 'main/docker-compose.yml', blob: true });
    expect(parseRepoRef('https://github.com/a/b.git')).toEqual({ owner: 'a', name: 'b' });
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

describe('quick scan picks the right manifests', () => {
  const app = `services:
  api:
    build: .
    ports: ["8080:8080"]
    depends_on: [db]
  db:
    image: postgres:16
`;
  it('ignores compose files in examples/tests and prefers the shallowest one', () => {
    const r = parse(heuristicDsl(snap([
      { path: 'examples/redis/docker-compose.yml', content: `services:
  redis:
    image: redis
` },
      { path: 'deploy/docker-compose.yml', content: app },
    ])));
    expect(r.diagram.nodes.map((n) => n.id).sort()).toEqual(['api', 'db', 'end_users']);
  });

  it('never makes a datastore the entry point; a datastore-only compose falls back to package.json', () => {
    const pkg = JSON.stringify({ name: 'shop', dependencies: { express: '4', pg: '8' } });
    const r = parse(heuristicDsl(snap([
      { path: 'docker-compose.yml', content: `services:
  db:
    image: postgres
    ports: ["5432:5432"]
` },
      { path: 'package.json', content: pkg },
    ])));
    expect(r.diagram.edges.map((e) => e.id)).toEqual(expect.arrayContaining(['end_users->shop', 'shop->database']));
  });

  it('starts flows at workers that nobody calls', () => {
    const r = parse(heuristicDsl(snap([{ path: 'compose.yaml', content: `services:
  worker:
    build: .
    depends_on: [queue]
  queue:
    image: rabbitmq
` }])));
    expect(r.diagnostics).toEqual([]);
    expect(r.diagram.nodes.some((n) => n.id === 'end_users')).toBe(false);
    expect(r.diagram.flows[0].steps).toEqual([{ from: 'worker', to: 'queue' }]);
  });
});

describe('shape guessing uses whole words', () => {
  it.each([
    ['adminer', 'box'], ['Admin', 'user'], ['Main DB', 'database'], ['databases', 'database'], ['redis7', 'cache'],
    ['Payment component', 'box'], ['mxgraph.aws4.dynamodb', 'nosql'], ['Key Vault', 'kms'], ['Load Balancer', 'loadbalancer'],
  ])('%s -> %s', (text, kind) => expect(inferKind(text)).toBe(kind));
});

describe('AI route guards', () => {
  it('rejects private, credentialed and non-http provider URLs in production', async () => {
    const env = process.env as Record<string, string | undefined>;
    const prev = env.NODE_ENV;
    env.NODE_ENV = 'production';
    try {
      await expect(checkBaseUrl('http://169.254.169.254/latest')).rejects.toThrow(/private/);
      await expect(checkBaseUrl('http://127.0.0.1:11434/v1')).rejects.toThrow(/private/);
      await expect(checkBaseUrl('http://[::ffff:10.0.0.1]/v1')).rejects.toThrow(/private/);
      await expect(checkBaseUrl('file:///etc/passwd')).rejects.toThrow(/https/);
      await expect(checkBaseUrl('https://user:pw@example.com')).rejects.toThrow(/credentials/);
      await expect(checkBaseUrl('http://8.8.8.8/v1')).rejects.toThrow(/https/);
      await expect(checkBaseUrl('https://8.8.8.8/v1/')).resolves.toBe('https://8.8.8.8/v1');
    } finally {
      env.NODE_ENV = prev;
    }
  });

  it('allows local model servers in development', async () => {
    await expect(checkBaseUrl('http://127.0.0.1:11434/v1')).resolves.toBe('http://127.0.0.1:11434/v1');
  });

  it('rate limits per IP', () => {
    const req = () => new Request('http://x/api', { headers: { 'x-forwarded-for': '203.0.113.9' } });
    for (let i = 0; i < 10; i++) rateLimit(req());
    expect(() => rateLimit(req())).toThrow(/Too many/);
    expect(() => rateLimit(new Request('http://x/api', { headers: { 'x-forwarded-for': '203.0.113.10' } }))).not.toThrow();
  });
});
