import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { ChatFn } from './prompt';

export interface ProviderConfig {
  provider: 'anthropic' | 'openai';
  apiKey?: string;
  model?: string;
  /** OpenAI-compatible endpoints only, e.g. https://api.openai.com/v1 or http://localhost:11434/v1 */
  baseUrl?: string;
}

export const DEFAULT_CLAUDE_MODEL = 'claude-opus-5-5';
/** Models that accept `output_config.effort`. */
const EFFORT_MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-1']);
/** Models that accept the server-side refusal fallback in its "default" form. */
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-1']);

export class AiError extends Error {
  constructor(message: string, public status = 500) { super(message); }
}

export function serverHasClaudeKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

function claudeChat(cfg: ProviderConfig): ChatFn {
  if (!cfg.apiKey && !serverHasClaudeKey()) {
    throw new AiError('No Claude API key. Paste one in AI settings, or set ANTHROPIC_API_KEY for the Next.js server.', 401);
  }
  const client = new Anthropic(cfg.apiKey ? { apiKey: cfg.apiKey } : {});
  const model = cfg.model?.trim() || DEFAULT_CLAUDE_MODEL;

  return async (system, turns) => {
    const messages: Anthropic.Beta.BetaMessageParam[] = turns.map((t) =>
      t.role === 'assistant' && t.raw
        ? { role: 'assistant', content: t.raw as Anthropic.Beta.BetaContentBlockParam[] }
        : { role: t.role, content: t.text },
    );
    try {
      const stream = client.beta.messages.stream({
        model,
        max_tokens: 32000,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages,
        ...(EFFORT_MODELS.has(model) ? { output_config: { effort: 'medium' as const } } : {}),
        ...(FALLBACK_MODELS.has(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      });
      const msg = await stream.finalMessage();
      if (msg.stop_reason === 'refusal') throw new AiError('Claude declined this request. Try rephrasing it.', 422);
      const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n');
      return { text, raw: msg.content };
    } catch (e) {
      if (e instanceof AiError) throw e;
      if (e instanceof Anthropic.AuthenticationError) throw new AiError('Claude rejected the API key.', 401);
      if (e instanceof Anthropic.PermissionDeniedError) throw new AiError(`This key cannot use ${model}.`, 403);
      if (e instanceof Anthropic.NotFoundError) throw new AiError(`Unknown model "${model}".`, 404);
      if (e instanceof Anthropic.RateLimitError) throw new AiError('Claude rate limit reached. Wait a moment and retry.', 429);
      if (e instanceof Anthropic.BadRequestError) throw new AiError(`Claude: ${e.message}`, 400);
      if (e instanceof Anthropic.APIError) throw new AiError(`Claude API error ${e.status ?? ''}: ${e.message}`, 502);
      throw new AiError(`Could not reach Claude: ${(e as Error).message}`, 502);
    }
  };
}

/** Any OpenAI-compatible chat completions endpoint (OpenAI, OpenRouter, Groq, Ollama, LM Studio...). */
function openAiCompatibleChat(cfg: ProviderConfig): ChatFn {
  const base = (cfg.baseUrl?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (!cfg.model?.trim()) throw new AiError('Choose a model name for the OpenAI-compatible provider.', 400);
  return async (system, turns) => {
    let res: Response;
    try {
      res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) },
        body: JSON.stringify({
          model: cfg.model,
          messages: [{ role: 'system', content: system }, ...turns.map((t) => ({ role: t.role, content: t.text }))],
        }),
      });
    } catch (e) {
      throw new AiError(`Could not reach ${base}: ${(e as Error).message}`, 502);
    }
    const body = await res.text();
    if (!res.ok) throw new AiError(`${base} answered ${res.status}: ${body.slice(0, 300)}`, res.status === 401 ? 401 : 502);
    const json = JSON.parse(body) as { choices?: { message?: { content?: string } }[] };
    return { text: json.choices?.[0]?.message?.content ?? '' };
  };
}

export function chatFor(cfg: ProviderConfig): ChatFn {
  return cfg.provider === 'openai' ? openAiCompatibleChat(cfg) : claudeChat(cfg);
}
