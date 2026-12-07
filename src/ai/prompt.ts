import { GROUPS, SHAPES } from '../library/shapes';
import { parse, type Diagnostic } from '../dsl/parser';

/** System prompt that teaches the model the draw-as-code DSL. Stable text, so it caches well. */
export const SYSTEM_PROMPT = `You design technical diagrams for "draw-as-code", an app that renders a small text DSL as an animated architecture diagram.

Reply with the complete diagram in ONE fenced code block tagged \`dsl\`. Outside the block, write at most one short sentence.

# DSL reference

title "Diagram title"
direction LR            # LR (left to right, default) or TB (top to bottom)

## Nodes
<kind> <id> "Label" [color=#hex] [comment="what this part does, in plain words"]
Ids are snake_case and unique. Kinds:
${SHAPES.map((s) => `- ${s.kind}: ${s.title}`).join('\n')}

## Containers (nest freely; nodes inside belong to the container)
<groupkind> <id> "Label" {
  service a "A"
}
Group kinds: ${GROUPS.map((g) => g.kind).join(', ')}

## Entities with fields (ERD, database schema, UML class)
entity users "Users" {
  id uuid PK
  email text UK
  team_id uuid FK
}
Any node can list fields this way, one per line: name, then type and flags (PK, FK, UK, NN).

## Swimlanes (BPMN, workflows): lanes stack as bands, optionally inside a pool
pool shop "Shop" {
  lane sales "Sales" {
    task quote "Send quote"
  }
}

## Edges (declare every connection that a flow will use)
a -> b : label        # synchronous call
a ~> b : label        # asynchronous message / event
a => b : label        # emphasised / control path
a -> b, c             # fan-out
a -> b -> c           # chain

## Flows (the animation: data moving over existing edges)
flow "Name" color=#hex {
  a -> b "what travels" 800ms     # duration optional, default 1000ms
  & a -> c "in parallel"          # '&' runs together with the previous step
  & a -> d delay=0.5s              # optional: leaves 0.5 s after its moment starts
  a <- b "response"               # travels back along the edge a -> b
  b -> c "query" note="Plain-language caption shown while this step plays"
}

# Rules
- Every flow step must follow an edge declared above (in either direction). Steps without an edge are errors.
- Every node should appear in at least one flow, so a beginner can see why each part exists.
- Give every step a short note="..." (under 90 characters) that explains to a beginner what happens and why, e.g. note="The CDN has no copy yet, so it fetches the file from storage".
- Give every important node a short comment="..." (under 90 characters) saying what it does in THIS system, e.g. comment="Keeps sessions so users stay logged in". It is shown when the flow reaches the node.
- For code-level diagrams use class, interface, object (instances), enum, method, record (DTO/struct), module, package, endpoint, event, state and table nodes.
- Write 1 to 3 flows that tell the main stories (e.g. "Read path", "Write path", "Failure"), 4 to 12 steps each. Step labels say what data moves ("POST /orders", "JWT", "OrderPlaced").
- Prefer 5 to 18 nodes. Use containers for real boundaries (VPC, cluster, region) or to group related classes.
- Use distinct flow colors such as #6366f1 #22c55e #f59e0b #ef4444 #0ea5e9 #d946ef.
- Do not write coordinates; layout is automatic.

# Example
\`\`\`dsl
title "Checkout"
direction LR
browser web "Web App"
vpc prod "Production VPC" {
  loadbalancer alb "ALB" comment="Spreads requests over several Orders servers"
  service orders "Orders API" comment="Owns everything about orders"
  database pg "Postgres" comment="The source of truth for orders"
}
queue events "Order events"
worker mailer "Email worker"
web -> alb : HTTPS
alb -> orders
orders -> pg : SQL
orders ~> events : publish
events ~> mailer : consume
flow "Place order" color=#22c55e {
  web -> alb "POST /orders" note="The shopper clicks Buy; the browser sends the order"
  alb -> orders note="The load balancer picks a healthy Orders server"
  orders -> pg "INSERT order" note="The order is saved permanently"
  orders -> events "OrderPlaced" note="Other services are told, without waiting for them"
  web <- alb "201 Created" note="The shopper sees the confirmation right away"
  events -> mailer "send receipt" note="In the background, a worker emails the receipt"
}
\`\`\``;

export function buildRequest(opts: { instruction: string; currentDsl?: string; context?: string }): string {
  const parts: string[] = [];
  if (opts.context) parts.push(opts.context);
  if (opts.currentDsl?.trim()) {
    parts.push(`Here is the current diagram. Modify it as requested and return the FULL updated DSL (keep existing ids where possible).\n\n\`\`\`dsl\n${opts.currentDsl.trim()}\n\`\`\``);
  }
  parts.push(`Request: ${opts.instruction.trim() || 'Create a clear architecture diagram.'}`);
  return parts.join('\n\n');
}

/** Pull the DSL out of a model reply (fenced block preferred, else the whole text). */
export function extractDsl(text: string): string {
  const fences = [...text.matchAll(/```[a-zA-Z]*\s*\n([\s\S]*?)```/g)].map((m) => m[1]);
  if (fences.length) return fences.sort((a, b) => b.length - a.length)[0].trim();
  return text.trim();
}

export function describeDiagnostics(dsl: string, diags: Diagnostic[]): string {
  return diags
    .map((d) => {
      const line = dsl.slice(0, d.from).split('\n').length;
      const src = dsl.split('\n')[line - 1]?.trim() ?? '';
      return `- line ${line} (${d.severity}): ${d.message}   >> ${src}`;
    })
    .join('\n');
}

export interface Turn { role: 'user' | 'assistant'; text: string; raw?: unknown }
export type ChatFn = (system: string, turns: Turn[]) => Promise<{ text: string; raw?: unknown }>;

/**
 * Ask the model for DSL, validate it with the real parser and give it up to two
 * repair rounds with the exact diagnostics.
 */
export async function generateDsl(chat: ChatFn, userText: string, maxRounds = 3): Promise<{ dsl: string; rounds: number; warnings: string[] }> {
  const turns: Turn[] = [{ role: 'user', text: userText }];
  let last = '';
  for (let round = 1; round <= maxRounds; round++) {
    const reply = await chat(SYSTEM_PROMPT, turns);
    const dsl = extractDsl(reply.text);
    const r = parse(dsl);
    if (!r.diagram.nodes.length) throw new Error('The model did not return a diagram.');
    last = dsl;
    if (!r.diagnostics.length) return { dsl, rounds: round, warnings: [] };
    if (round === maxRounds) {
      if (r.hasErrors) throw new Error(`The model's diagram still has errors:\n${describeDiagnostics(dsl, r.diagnostics)}`);
      return { dsl: last, rounds: round, warnings: r.diagnostics.map((d) => d.message) };
    }
    turns.push({ role: 'assistant', text: reply.text, raw: reply.raw });
    turns.push({
      role: 'user',
      text: `The parser reported these problems:\n${describeDiagnostics(dsl, r.diagnostics)}\n\nFix them (add the missing edges or correct the syntax) and return the complete corrected DSL.`,
    });
  }
  return { dsl: last, rounds: maxRounds, warnings: [] };
}
