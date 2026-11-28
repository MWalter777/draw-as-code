import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight, BookOpen, Code2, Download, Github, GraduationCap, Link2, MessageSquareText, MonitorSmartphone, Play,
  ScanEye, Shapes, Sparkles, Upload, Workflow,
} from 'lucide-react';
import { diagramFromDsl, loadTemplate } from '../library/load';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../library/templates';
import { SHAPES } from '../library/shapes';
import { contentBounds, renderToSvg, BUBBLE_ROOM } from '../render/svg';
import { LiveDiagram, ShareRedirect } from '../components/landing/LiveDiagram';

export const metadata: Metadata = {
  title: 'draw-as-code: animated architecture diagrams you can read like a story',
  description:
    'Draw a system on a canvas or as code, then press Play to watch requests move through it, step by step, with plain-language captions. 34 templates, AI and GitHub import, GIF/MP4 export. Free, in your browser.',
  openGraph: {
    title: 'draw-as-code',
    description: 'Architecture diagrams that move: watch the data flow, step by step.',
    type: 'website',
  },
};

export const dynamic = 'force-static';

const HERO_DSL = `title "Checkout"
direction LR
browser web "Web shop" comment="Where the customer clicks Buy"
gateway gw "API gateway" comment="Checks the login token, then routes the call"
service orders "Orders service" comment="Business rules: stock, prices, totals"
cache redis "Cache" comment="Hot product prices kept in memory"
database pg "Postgres" comment="The permanent record of every order"
queue q "Email queue" comment="Work for later, so checkout stays fast"
worker mail "Email worker" comment="Sends the receipt in the background"
web -> gw : HTTPS
gw -> orders
orders -> redis : prices
orders -> pg : SQL
orders ~> q : enqueue
q ~> mail
flow "Checkout" color=#6366f1 {
  web -> gw "POST /orders" note="The customer clicks Buy and the browser sends the order"
  gw -> orders "verified" note="The gateway checks who is calling, then routes the request"
  orders -> redis "prices?" note="Prices come from the in-memory cache in under a millisecond"
  orders -> pg "INSERT order" note="The order is saved permanently in the database"
  orders -> q "SendReceipt" note="The email is queued instead of sent now, so checkout stays fast"
  web <- gw "201 Created" note="The customer sees the confirmation right away"
  q -> mail "SendReceipt" note="Meanwhile, a background worker sends the receipt"
}`;

const FEATURED = ['microservices', 'request-in-code', 'tls-handshake', 'saga', 'kubernetes', 'observer', 'oauth', 'order-state-machine'];

const FEATURES = [
  { icon: Play, title: 'Watch the data flow', text: 'Press Play and requests travel along the arrows, step by step: calls, replies, parallel fan-out and background work.' },
  { icon: MessageSquareText, title: 'Captions and comments', text: 'Every step can carry a plain-language caption, and every node a comment that pops up when the data reaches it.' },
  { icon: ScanEye, title: 'Follow the flow', text: 'The camera zooms in on the step that is running and glides along with the data. Great for presenting.' },
  { icon: Code2, title: 'Canvas and code, in sync', text: 'Drag shapes or type a tiny text language. Both stay in sync, so diagrams live happily in Git and code review.' },
  { icon: Sparkles, title: 'Ask AI', text: 'Describe a system or a change in plain words. Claude (or any OpenAI-compatible model) writes it, checked by the real parser.' },
  { icon: Github, title: 'From a GitHub repo', text: 'Paste a repository URL and get a first diagram from its docker-compose or package files, no AI key needed.' },
  { icon: BookOpen, title: 'Every element explains itself', text: `${SHAPES.length} elements, from load balancers to classes and enums, each with what it is, what it is for and how to use it.` },
  { icon: Download, title: 'Export anywhere', text: 'PNG, SVG, animated GIF and MP4 with captions, Mermaid, JSON. Import draw.io and Mermaid files too.' },
  { icon: Link2, title: 'Share with one link', text: 'The whole diagram travels inside the link. Nothing is uploaded; whoever opens it gets their own copy.' },
];

const STEPS = [
  { icon: Shapes, title: 'Draw or describe', text: 'Start from one of 34 templates, drag shapes, write a few lines of code, ask the AI or import a repository.' },
  { icon: Workflow, title: 'Record the story', text: 'Click arrows in order to record a flow. Add a caption to each step and a comment to each node.' },
  { icon: Play, title: 'Press Play and share', text: 'Present it live with the follow camera, send a link, or export a GIF for your docs and pull requests.' },
];

const FAQ = [
  { q: 'Is it free? Do I need an account?', a: 'Yes, it is free and there is no sign-up. The studio runs entirely in your browser.' },
  { q: 'Where are my diagrams stored?', a: 'In your own browser (IndexedDB). Nothing is sent to a server unless you use the AI or GitHub features, and share links keep the diagram inside the URL itself.' },
  { q: 'Do I need an AI key?', a: 'No. Everything works without AI. If you want "Ask AI", paste your own Claude or OpenAI-compatible key, or use "Copy prompt" with any chatbot and paste the answer back.' },
  { q: 'Can I bring my draw.io or Mermaid diagrams?', a: 'Yes. Drop a .drawio file (AWS, Azure and GCP shapes are mapped) or a Mermaid flowchart onto the window. You can export back to Mermaid too.' },
  { q: 'Who is it for?', a: 'Engineers explaining a system, teams onboarding new people, teachers and students learning how things work, and anyone preparing for a system-design interview.' },
  { q: 'Does it work on a phone or tablet?', a: 'Yes. Panels turn into drawers, the play bar adapts, and the camera follows the flow automatically on small screens.' },
];

async function heroData(direction: 'LR' | 'TB') {
  const d = await diagramFromDsl(HERO_DSL.replace('direction LR', `direction ${direction}`));
  const b = contentBounds(d);
  const pad = 28;
  const frame = { x: b.x - pad, y: b.y - pad - BUBBLE_ROOM + 10, w: b.w + pad * 2, h: b.h + pad * 2 + BUBBLE_ROOM - 10 };
  const base = renderToSvg(d, { frame, idPrefix: `hero-${direction}`, background: false }).svg;
  return { d, base, frame };
}

async function thumbnails() {
  return Promise.all(
    FEATURED.map(async (id) => {
      const t = TEMPLATES.find((x) => x.id === id)!;
      const d = await loadTemplate(id);
      const svg = renderToSvg(d, { padding: 24, idPrefix: `t-${id}`, background: false }).svg;
      return { t, svg, flows: d.flows.length, nodes: d.nodes.length };
    }),
  );
}

function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 shadow-md shadow-indigo-500/30">
        <svg width="17" height="17" viewBox="0 0 32 32" aria-hidden><circle cx="9" cy="16" r="4" fill="white" /><circle cx="23" cy="9" r="4" fill="white" /><circle cx="23" cy="23" r="4" fill="white" /><path d="M12 15l8-5M12 17l8 5" stroke="white" strokeWidth="2.4" /></svg>
      </span>
      <span className="text-[16px] font-bold tracking-tight text-slate-900">draw<span className="text-indigo-500">-as-</span>code</span>
    </span>
  );
}

export default async function Landing() {
  // Wide screens get the left-to-right layout, phones a top-to-bottom one that stays readable.
  const [hero, heroTall, thumbs] = await Promise.all([heroData('LR'), heroData('TB'), thumbnails()]);
  return (
    <div className="lp min-h-screen bg-white text-slate-900">
      <ShareRedirect />

      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6" aria-label="Main">
          <Link href="/" aria-label="draw-as-code home"><Logo /></Link>
          <div className="hidden items-center gap-6 text-[14px] text-slate-600 md:flex">
            <a href="#features" className="hover:text-slate-900">Features</a>
            <a href="#how" className="hover:text-slate-900">How it works</a>
            <a href="#templates" className="hover:text-slate-900">Templates</a>
            <a href="#faq" className="hover:text-slate-900">FAQ</a>
          </div>
          <Link href="/app" className="lp-btn lp-btn-primary ml-auto" data-testid="lp-nav-cta">Open the studio <ArrowRight size={16} /></Link>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="lp-hero relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <span className="lp-eyebrow"><Sparkles size={14} /> Architecture diagrams that move</span>
              <h1 className="mt-5 text-[38px] font-extrabold leading-[1.08] tracking-tight sm:text-[58px]">
                Draw your system.<br />
                <span className="lp-gradient-text">Watch the data flow.</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-600 sm:text-[19px]">
                Sketch an architecture on a canvas or as code, then press Play: requests travel through it step by step, with plain-language captions that explain what happens and why.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/app" className="lp-btn lp-btn-primary lp-btn-lg" data-testid="lp-hero-cta">Start drawing, it&apos;s free <ArrowRight size={18} /></Link>
                <a href="#templates" className="lp-btn lp-btn-ghost lp-btn-lg">Browse {TEMPLATES.length} templates</a>
              </div>
              <p className="mt-4 text-[13px] text-slate-500">No sign-up · Runs in your browser · Your diagrams stay on your device</p>
            </div>

            <div className="lp-window mx-auto mt-12 max-w-5xl">
              <div className="lp-window-bar">
                <span className="lp-dot bg-rose-400" /><span className="lp-dot bg-amber-400" /><span className="lp-dot bg-emerald-400" />
                <span className="ml-3 truncate text-[12.5px] text-slate-500">Checkout · flow “Checkout” playing</span>
                <span className="lp-live-badge ml-auto"><span className="lp-live-pulse" /> Live</span>
              </div>
              <div className="hidden p-6 sm:block">
                <LiveDiagram diagram={hero.d} base={hero.base} frame={hero.frame} />
              </div>
              <div className="p-3 sm:hidden">
                <LiveDiagram diagram={heroTall.d} base={heroTall.base} frame={heroTall.frame} />
              </div>
            </div>
          </div>
        </section>

        {/* Audience */}
        <section className="border-y border-slate-100 bg-slate-50/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-[14px] text-slate-500 sm:px-6">
            <span className="font-semibold text-slate-700">Made for</span>
            <span>Architecture reviews</span><span>Onboarding new engineers</span><span>Teaching &amp; learning</span><span>System-design interviews</span><span>Docs &amp; pull requests</span>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="lp-h2">A diagram that tells the story</h2>
            <p className="lp-lead">Static boxes and arrows hide the most important part: what actually happens, in what order. draw-as-code shows it.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="lp-card">
                <span className="lp-icon"><Icon size={20} /></span>
                <h3 className="mt-4 text-[16.5px] font-semibold">{title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Code + explain */}
        <section className="lp-dark">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 className="lp-h2 text-white">Diagrams as code, without the pain</h2>
              <p className="mt-4 text-[16.5px] leading-relaxed text-slate-300">
                A few readable lines describe the nodes, the arrows and the story. Edit the text and the canvas updates; drag on the canvas and the text updates. Keep it in Git, review it in pull requests, generate it with AI.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] text-slate-300">
                <li className="flex gap-3"><span className="lp-check">✓</span> Errors are underlined as you type, and the canvas keeps the last valid version</li>
                <li className="flex gap-3"><span className="lp-check">✓</span> <code className="lp-code">note=&quot;…&quot;</code> captions each step, <code className="lp-code">comment=&quot;…&quot;</code> explains each node</li>
                <li className="flex gap-3"><span className="lp-check">✓</span> Automatic layout: you never write coordinates</li>
              </ul>
            </div>
            <pre className="lp-pre" aria-label="Example of the diagram language">
<span className="k">service</span> orders <span className="s">&quot;Orders&quot;</span> <span className="a">comment</span>=<span className="s">&quot;Owns every order&quot;</span>{'\n'}
<span className="k">database</span> pg <span className="s">&quot;Postgres&quot;</span>{'\n'}
<span className="k">queue</span> q <span className="s">&quot;Email queue&quot;</span>{'\n\n'}
orders <span className="o">-&gt;</span> pg : <span className="c">SQL</span>{'\n'}
orders <span className="o">~&gt;</span> q : <span className="c">enqueue</span>{'\n\n'}
<span className="k">flow</span> <span className="s">&quot;Checkout&quot;</span> <span className="a">color</span>=<span className="n">#6366f1</span> {'{'}{'\n'}
{'  '}orders <span className="o">-&gt;</span> pg <span className="s">&quot;INSERT order&quot;</span>{'\n'}
{'    '}<span className="a">note</span>=<span className="s">&quot;The order is saved for good&quot;</span>{'\n'}
{'  '}orders <span className="o">-&gt;</span> q <span className="s">&quot;SendReceipt&quot;</span> <span className="n">600ms</span>{'\n'}
{'}'}
            </pre>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="lp-h2">From idea to animated diagram in minutes</h2>
            <p className="lp-lead">New to diagrams? A two-minute guided tour builds your first one with you.</p>
          </div>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="lp-card relative">
                <span className="lp-step-num">{i + 1}</span>
                <span className="lp-icon"><Icon size={20} /></span>
                <h3 className="mt-4 text-[16.5px] font-semibold">{title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13.5px] text-slate-500">
            <span className="flex items-center gap-1.5"><GraduationCap size={15} /> Guided tour</span>
            <span className="flex items-center gap-1.5"><Upload size={15} /> Import draw.io &amp; Mermaid</span>
            <span className="flex items-center gap-1.5"><MonitorSmartphone size={15} /> Desktop, tablet &amp; phone</span>
          </div>
        </section>

        {/* Templates */}
        <section id="templates" className="scroll-mt-20 border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <h2 className="lp-h2">{TEMPLATES.length} templates that already move</h2>
                <p className="lp-lead !mx-0 text-left">Every template comes with animated flows, step captions and a comment on every node. Open one and press Play.</p>
              </div>
              <Link href="/app" className="lp-btn lp-btn-ghost shrink-0">See all templates <ArrowRight size={16} /></Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {TEMPLATE_CATEGORIES.map((c) => (
                <span key={c} className="lp-chip">{c} <span className="text-slate-400">{TEMPLATES.filter((t) => t.category === c).length}</span></span>
              ))}
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {thumbs.map(({ t, svg, flows, nodes }) => (
                <Link key={t.id} href={`/app?template=${t.id}`} className="lp-tpl group" data-testid={`lp-template-${t.id}`}>
                  <div className="lp-tpl-thumb [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
                  <div className="p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">{t.category}</div>
                    <h3 className="mt-1 font-semibold group-hover:text-indigo-600">{t.name}</h3>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-slate-600">{t.description}</p>
                    <div className="mt-3 flex items-center gap-1.5 text-[12.5px] font-medium text-indigo-600">
                      <Play size={13} fill="currentColor" /> {flows} animated flow{flows === 1 ? '' : 's'} · {nodes} nodes
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6">
          <h2 className="lp-h2 text-center">Questions</h2>
          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="lp-faq group">
                <summary>{q}<span className="lp-faq-icon" aria-hidden>+</span></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="lp-cta mx-auto max-w-5xl">
            <h2 className="text-[28px] font-bold leading-tight text-white sm:text-[36px]">See your system come alive</h2>
            <p className="mt-3 text-[16.5px] text-indigo-100">Open the studio, pick a template and press Play. It takes ten seconds.</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/app" className="lp-btn lp-btn-white lp-btn-lg" data-testid="lp-final-cta">Open the studio <ArrowRight size={18} /></Link>
              <Link href="/app?new=1" className="lp-btn lp-btn-outline-white lp-btn-lg">Start from a blank canvas</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-[13.5px] text-slate-500 sm:flex-row sm:px-6">
          <Logo />
          <div className="flex flex-wrap justify-center gap-5">
            <a href="#features" className="hover:text-slate-800">Features</a>
            <a href="#templates" className="hover:text-slate-800">Templates</a>
            <a href="#faq" className="hover:text-slate-800">FAQ</a>
            <Link href="/app" className="hover:text-slate-800">Studio</Link>
          </div>
          <span>Your diagrams stay in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
