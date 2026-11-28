import { AiError, chatFor, type ProviderConfig } from '@/ai/providers';
import { limitText, rateLimit, readJsonBody } from '@/ai/guard';
import { buildRequest, generateDsl } from '@/ai/prompt';

export const runtime = 'nodejs';
export const maxDuration = 300;

interface Body extends ProviderConfig { instruction?: string; currentDsl?: string }

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await readJsonBody<Body>(req);
    body.instruction = limitText(body.instruction, 8_000, 'instruction');
    body.currentDsl = limitText(body.currentDsl, 120_000, 'currentDsl');
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: e instanceof AiError ? e.status : 400 });
  }
  if (!body.instruction?.trim()) return Response.json({ error: 'Describe the diagram you want.' }, { status: 400 });
  try {
    rateLimit(req);
    const chat = await chatFor(body);
    const result = await generateDsl(chat, buildRequest({ instruction: body.instruction, currentDsl: body.currentDsl }));
    return Response.json(result);
  } catch (e) {
    const status = e instanceof AiError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
}
