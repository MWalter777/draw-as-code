# draw-as-code

Animated technical diagrams. Draw on a canvas or write code, and the two stay in sync. Play data flows through your architecture and export them as images, GIFs or video..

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

## Accounts and cloud storage (optional)

Without configuration the studio runs in guest mode: up to 5 diagrams kept in the browser.
With Supabase configured, people can sign in with Google or GitHub and save diagrams to
projects (Free plan: 3 projects, 5 diagrams in Default and 3 in each other project, 2 MB per
diagram, up to 3 collaborators per project), share public projects read-only, and keep editing
offline (unsaved changes stay in memory and sync when the connection returns).

* Setup, environment variables and OAuth: [docs/CLOUD_SETUP.md](docs/CLOUD_SETUP.md)
* Backups and recovery: [docs/BACKUPS.md](docs/BACKUPS.md)
* Database: `supabase/migrations/`; tests: `npm run test:db` and `npm run test:backup` (Docker)
* Admin dashboard: `/admin`, only for the account in `ADMIN_EMAIL`
* Routing: `/` shows the studio to signed-in users and redirects guests to the landing page at `/home`
* Backend architecture (modular monolith, ready for a NestJS API later): [docs/architecture/future-nestjs-migration.md](docs/architecture/future-nestjs-migration.md); API contract: [docs/architecture/api.md](docs/architecture/api.md)

## Pages

- `/`: landing page (static, server-rendered; template previews and the animated hero use the same renderer as the app). Old `/#share=...` links are forwarded to the studio.
- `/app`: the studio. `/app?template=<id>` opens a template, `/app?new=1` a blank canvas.

## Features

- **Canvas + code, synced.** Drag shapes, connect nodes and group them, or edit the DSL in the code panel (`Ctrl+/`). Invalid code shows inline errors and leaves the canvas on the last valid version.
- **Shape library (54 elements):** clients, DNS/CDN/WAF, load balancers, API gateways, services, functions, containers, databases, tables, files, caches, queues, topics, storage, search, auth, monitoring, keys/certificates/secrets, external APIs, and code-level elements: class, interface, object (instance), enum, method, data object (DTO/struct), module, package, caller, event, state and API endpoint, and **algorithm / flowchart** elements: start, end/return, step, decision (if/else, drawn with a diamond), loop (for/while), input/output, function call/recursion, variable, array, stack, hash map, tree node and graph vertex. In code you can write `if`, `while`, `for`, `return`, `var`, `list`, `map`, `tree` and more. Containers: region, VPC, AZ, subnet, cluster, namespace, autoscaling group.
- **Every element explains itself:** select a node to see _what it is_, _what it's for_, _how to use it in a diagram_ and real examples (also in the palette tooltips). The texts live in `src/library/shape-docs.ts`.
- **Node comments:** give any node your own comment (Inspector, or `comment="..."` in code). A small badge marks commented nodes, and while a flow plays a speech bubble shows the comment when the data reaches that node (toggle in the play bar; also drawn in GIF/MP4 exports).
- **46 templates** in 10 categories: architecture, scaling & HA, data, messaging, security, **cryptography** (TLS 1.3, envelope encryption, E2E chat, code signing, password hashing), **design patterns** (Observer, Strategy, Decorator, Adapter, Chain of responsibility, Circuit breaker, Transactional outbox), **code & classes** (an HTTP request inside the code, classes vs objects vs enums, an order state machine), **algorithms** (bubble sort, insertion sort, quicksort, merge sort, binary search, binary search tree, tree traversals, BFS, DFS, Dijkstra, recursion with memoization, Two Sum with a hash map; each flow traces a real run with the data shown at every step) and DevOps. Every node in every template takes part in at least one animated flow (a unit test enforces this).
- **Ask AI** (`Ctrl+I`): describe a system, or change the current diagram, and Claude (default `claude-opus-5-5`) or any OpenAI-compatible model (OpenAI, OpenRouter, Ollama…) writes the DSL. The result is checked by the real parser and sent back for repair if needed, and shown as a preview before it touches your canvas. No key? "Copy prompt" lets you use Claude.ai and paste the reply.
- **From GitHub** (top bar, no key needed): paste a public repo URL. "Quick scan" builds the diagram from docker-compose or package.json without any AI. "AI analysis" (optional) reads its README, compose/Docker/Kubernetes/Terraform files and manifests so the AI can draw the full runtime architecture.
- **Data-flow animation:** flows are ordered steps along edges, with request/response direction, parallel fan-out, per-step labels and timing. Record a flow by clicking edges (Flows tab). Shift-click records a response and Alt-click a parallel step.
- **Follow the flow** (camera button in the play bar, or `C`): while a flow plays, the view zooms in on the running step and glides along with the data. Pan or zoom yourself to take the camera back.
- **Step captions:** give any flow step a `note="..."` (or type it in the Flows tab) and it is shown as a plain-language caption while the step plays, and in GIF/MP4 exports. The AI writes notes for every step.
- **Share links:** "Share" copies a link that contains the whole diagram (compressed in the `#` part of the URL, so nothing is uploaded). Whoever opens it gets their own copy.
- **Export:** PNG (1–4×, transparent), SVG, animated GIF, MP4 (WebM fallback), project JSON, Mermaid, DSL.
- **Import:** `.dac.json`, draw.io (`.drawio`, compressed or not, multi-page, AWS/Azure/GCP shapes mapped), Mermaid flowcharts, DSL. You can also drop a file anywhere on the window.
- **Saving:** without an account, up to 5 diagrams autosave to your browser (IndexedDB); see the "Mine" tab. With an account (optional), diagrams save to your cloud projects.
- **Works on tablets and phones:** below 900 px the side panels become drawers (buttons at both ends of the top bar), secondary actions move into a "⋮" menu, the play bar stacks, tapping a node shows a chip that opens its details, and "follow the flow" is on by default on phones.

## DSL

```
title "Checkout"
direction LR                     # or TB
browser web "Web App" comment="What the user clicks"   # <kind> <id> "label" [color=#hex] [comment="..."]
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

| Path                        | Role                                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `src/dsl/`                  | Parser (with diagnostics) and canonical serializer                            |
| `src/render/`               | Pure SVG renderer, shared by the canvas, thumbnails and every exporter        |
| `src/animation/timeline.ts` | Pure flow timeline: packet positions and pulses at time _t_                   |
| `src/canvas/`               | React Flow integration (custom nodes, groups, floating edges, packet overlay) |
| `src/io/`                   | Native JSON, draw.io, Mermaid, PNG/SVG, GIF/MP4                               |
| `src/store/`                | Zustand store with undo/redo, editing actions, IndexedDB persistence          |
| `src/app/`                  | Next.js App Router shell (the studio is client-only)                          |

## Sharing code with a mobile app (React Native)

The domain code is kept free of React, the DOM and browser-only APIs, so a React Native app can import it as-is (a unit test, `tests/nodes-docs.test.ts`, fails if that ever changes):

- `src/model/` (types, geometry, ELK layout), `src/dsl/` (parser + serializer), `src/animation/timeline.ts` (packets, captions, comment bubbles at time _t_)
- `src/library/` (shapes, element docs, templates), `src/render/` (pure SVG strings: render with `react-native-svg`'s `SvgXml`)
- `src/io/native.ts`, `src/io/mermaid.ts`, `src/io/share.ts` (share links open in both apps), `src/ai/prompt.ts`

Platform-specific parts to rewrite for mobile: the canvas (`src/canvas/`), the panels (`src/components/`), raster export (`src/io/image.ts`, `video.ts`), draw.io import (uses `DOMParser`) and persistence (IndexedDB → AsyncStorage/SQLite). The Zustand stores work in React Native unchanged.

## Languages, legal pages and security

- **English and Spanish** everywhere: landing (`/` and `/es`), studio, mobile app. The studio has a
  language picker (top bar, ⋮ menu, command palette) and remembers the choice. Strings live in
  `src/i18n` (`en.ts`, `es.ts`, plus Spanish element docs, templates, tour, landing and legal texts).
  Adding a language = one dictionary + an entry in `LOCALES`; TypeScript flags missing keys.
- **Terms of use / Privacy policy**: `/terms`, `/privacy`, `/es/terms`, `/es/privacy`, linked from the
  landing footer, the studio inspector and the ⋮ menu. The mobile app asks to accept them on first run.
  They are a sensible starting point, not legal advice: have them reviewed and add the operator's contact details.
- **Security headers** (`next.config.ts`): Content-Security-Policy, X-Frame-Options DENY, nosniff,
  Referrer-Policy, Permissions-Policy, COOP, HSTS in production. AI routes reject oversized requests.

## Analytics

- **Vercel Web Analytics** (cookieless, no banner): turn it on in Vercel → project → Analytics →
  Enable. The site loads `/_vercel/insights/script.js` on production Vercel deployments only.
- **Google Tag Manager** (`NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX`) or **Google Analytics 4** directly
  (`NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX`). Both use Google's Consent Mode v2: cookieless by default,
  cookies only after the visitor clicks "Allow cookies" on the banner. With Tag Manager, add a
  "Google tag" (your G- ID, trigger: Initialization - All Pages) inside the container; events
  arrive as dataLayer custom events. Events sent: `export` (format), `support_click` (provider).

## Support button (donations)

A heart button in the studio top bar (⋮ menu on phones), a "Support" link in the landing
footer, and a gentle reminder after the 3rd export open a dialog with your donation links.
The reminder can be snoozed ("Not now", 30 days) or turned off for good ("I already support it").

Set your links in `.env.local` (see `.env.example`) and restart the dev server:

```
NEXT_PUBLIC_SUPPORT_KOFI=https://ko-fi.com/your-name
NEXT_PUBLIC_SUPPORT_BMC=https://buymeacoffee.com/your-name
NEXT_PUBLIC_SUPPORT_PAYPAL=https://paypal.me/your-name
NEXT_PUBLIC_SUPPORT_PATREON=https://patreon.com/your-name
```

Unset links appear as disabled placeholders. On Vercel, add the same variables under
Project → Settings → Environment Variables and redeploy.

## Ads

The website shows no ads (Vercel's terms do not allow them on this plan). The opt-in
"Show ads to support the project" switch exists only in the mobile app.

## Mobile app

The React Native (Expo SDK 58) app lives in the `mobile/` folder next to this one
(`../mobile`), and reuses the shared core in `src/`. See `../mobile/README.md` for features, how to build the Android APK and how to run it.
