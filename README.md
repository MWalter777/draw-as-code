# draw-as-code

Animated technical diagrams. Draw on a canvas or write code, and the two stay in sync. Play data flows through your architecture and export them as images, GIFs or video.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (Vitest)
npm run e2e        # end-to-end tests (Playwright, starts its own server on :5179)
npm run build      # production build
```

## AI setup (optional)

Create `.env.local` next to `package.json`:

```bash
ANTHROPIC_API_KEY=sk-ant-...   # or paste a key in the Ask AI dialog
GITHUB_TOKEN=ghp_...           # optional: higher GitHub rate limits / private repos
```

In production (`next build && next start`) the server's own `ANTHROPIC_API_KEY` is **not** shared with visitors unless you set `AI_SERVER_KEY_PUBLIC=1`; otherwise each user pastes their own key. AI routes are rate-limited per IP (`AI_RATE_LIMIT`, default 10 requests/minute), and custom provider URLs must be public `https` addresses (local models such as Ollama work in development only).

## Features

- **Canvas + code, synced.** Drag shapes, connect nodes and group them, or edit the DSL in the code panel (`Ctrl+/`). Invalid code shows inline errors and leaves the canvas on the last valid version.
- **Shape library:** clients, DNS/CDN/WAF, load balancers, API gateways, services, functions, containers, databases, caches, queues, topics, storage, search, auth, monitoring and external APIs. Containers: region, VPC, AZ, subnet, cluster, namespace, autoscaling group.
- **31 templates** in 8 categories: architecture, scaling & HA, data, messaging, security, **cryptography** (TLS 1.3, envelope encryption, E2E chat, code signing, password hashing), **design patterns** (Observer, Strategy, Decorator, Adapter, Chain of responsibility, Circuit breaker, Transactional outbox) and DevOps. Every node in every template takes part in at least one animated flow (a unit test enforces this).
- **Ask AI** (`Ctrl+I`): describe a system, or change the current diagram, and Claude (default `claude-opus-5-5`) or any OpenAI-compatible model (OpenAI, OpenRouter, Ollama…) writes the DSL. The result is checked by the real parser and sent back for repair if needed, and shown as a preview before it touches your canvas. No key? "Copy prompt" lets you use Claude.ai and paste the reply.
- **From GitHub** (top bar, no key needed): paste a public repo URL. "Quick scan" builds the diagram from docker-compose or package.json without any AI. "AI analysis" (optional) reads its README, compose/Docker/Kubernetes/Terraform files and manifests so the AI can draw the full runtime architecture.
- **Data-flow animation:** flows are ordered steps along edges, with request/response direction, parallel fan-out, per-step labels and timing. Record a flow by clicking edges (Flows tab). Shift-click records a response and Alt-click a parallel step.
- **Follow the flow** (camera button in the play bar, or `C`): while a flow plays, the view zooms in on the running step and glides along with the data. Pan or zoom yourself to take the camera back.
- **Step captions:** give any flow step a `note="..."` (or type it in the Flows tab) and it is shown as a plain-language caption while the step plays, and in GIF/MP4 exports. The AI writes notes for every step.
- **Share links:** "Share" copies a link that contains the whole diagram (compressed in the `#` part of the URL, so nothing is uploaded). Whoever opens it gets their own copy.
- **Export:** PNG (1–4×, transparent), SVG, animated GIF, MP4 (WebM fallback), project JSON, Mermaid, DSL.
- **Import:** `.dac.json`, draw.io (`.drawio`, compressed or not, multi-page, AWS/Azure/GCP shapes mapped), Mermaid flowcharts, DSL. You can also drop a file anywhere on the window.
- **Saving:** diagrams autosave to your browser (IndexedDB). See the "Mine" tab.

## DSL

```
title "Checkout"
direction LR                     # or TB
browser web "Web App"            # <kind> <id> "label" [color=#hex]
vpc prod "Production" {          # containers nest
  lb  alb "ALB"
  svc orders "Orders API"
}
web -> alb : HTTPS               # -> sync   ~> async   => emphasis
alb -> orders, users             # fan-out
flow "Place order" color=#22c55e {
  web -> alb "POST /orders" 800ms
  & alb -> users                 # parallel with previous step
  web <- alb "201"               # response travels backwards
  orders -> pg "INSERT" note="The order is saved"   # caption while it plays
}
```

## Architecture

There is one canonical model (`src/model/types.ts`), and every feature is an adapter over it:

| Path | Role |
|---|---|
| `src/dsl/` | Parser (with diagnostics) and canonical serializer |
| `src/render/` | Pure SVG renderer, shared by the canvas, thumbnails and every exporter |
| `src/animation/timeline.ts` | Pure flow timeline: packet positions and pulses at time *t* |
| `src/canvas/` | React Flow integration (custom nodes, groups, floating edges, packet overlay) |
| `src/io/` | Native JSON, draw.io, Mermaid, PNG/SVG, GIF/MP4 |
| `src/store/` | Zustand store with undo/redo, editing actions, IndexedDB persistence |
| `src/app/` | Next.js App Router shell (the studio is client-only) |
