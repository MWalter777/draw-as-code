import { AiError, chatFor, serverHasClaudeKey, type ProviderConfig } from '@/ai/providers';
import { buildRequest, generateDsl } from '@/ai/prompt';
import { limitText, rateLimit, readJsonBody } from '@/ai/guard';
import { fetchRepo, heuristicDsl, repoContext } from '@/ai/repo';

export const runtime = 'nodejs';
export const maxDuration = 300;

interface Body extends ProviderConfig { repo?: string; instruction?: string; mode?: 'ai' | 'heuristic'; githubToken?: string }

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await readJsonBody<Body>(req, 20_000);
    body.repo = limitText(body.repo, 500, 'repo');
    body.instruction = limitText(body.instruction, 4_000, 'instruction');
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: e instanceof AiError ? e.status : 400 });
  }
  if (!body.repo?.trim()) return Response.json({ error: 'Paste a GitHub repository URL.' }, { status: 400 });

  let repo;
  try {
    rateLimit(req);
    repo = await fetchRepo(body.repo, body.githubToken || process.env.GITHUB_TOKEN);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: e instanceof AiError ? e.status : 400 });
  }
  const files = repo.files.map((f) => f.path);
  const scope = { branch: repo.branch, subdir: repo.subdir || undefined, truncated: repo.truncated };

  const canAi = body.provider === 'openai' ? Boolean(body.model) : Boolean(body.apiKey) || serverHasClaudeKey();
  if (body.mode === 'heuristic' || !canAi) {
    try {
      return Response.json({ dsl: heuristicDsl(repo), source: 'heuristic', files, ...scope, rounds: 0, warnings: [] });
    } catch (e) {
      return Response.json({ error: (e as Error).message }, { status: 422 });
    }
  }
  try {
    const result = await generateDsl(await chatFor(body), buildRequest({ context: repoContext(repo), instruction: body.instruction || `Create the architecture diagram of ${repo.owner}/${repo.name}.` }));
    return Response.json({ ...result, source: 'ai', files, ...scope });
  } catch (e) {
    const status = e instanceof AiError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
}
