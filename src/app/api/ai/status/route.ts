import { serverHasClaudeKey, DEFAULT_CLAUDE_MODEL } from '@/ai/providers';

export const runtime = 'nodejs';

export function GET() {
  return Response.json({ serverClaudeKey: serverHasClaudeKey(), defaultModel: DEFAULT_CLAUDE_MODEL, githubToken: Boolean(process.env.GITHUB_TOKEN) });
}
