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

## Features

- **Canvas + code, synced.** Drag shapes, connect nodes and group them, or edit the DSL in the code panel (`Ctrl+/`). Invalid code shows inline errors and leaves the canvas on the last valid version.
- **Shape library:** clients, DNS/CDN/WAF, load balancers, API gateways, services, functions, containers, databases, caches, queues, topics, storage, search, auth, monitoring and external APIs. Containers: region, VPC, AZ, subnet, cluster, namespace, autoscaling group.
- **Templates:** microservices, 3-tier web app, event-driven/Kafka, CQRS, serverless + CDN, CI/CD. Each comes with animated flows.
- **Data-flow animation:** flows are ordered steps along edges, with request/response direction, parallel fan-out, per-step labels and timing. Record a flow by clicking edges (Flows tab). Shift-click records a response and Alt-click a parallel step.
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
