import { EVENTS, pageType, reportPath, stripUrl, trackEvent, type EventName, type Params } from './events';

/**
 * Page views and declarative click tracking.
 *
 * Clicks: only elements marked with data-track="<event name>" are tracked, plus links that leave
 * the site (outbound_link_click) and plain links to another page of this site
 * (internal_navigation). Nothing else is listened to, and input values are never read.
 *
 *   <a href="/app" data-track="primary_cta_clicked" data-track-id="hero_open_studio" data-track-section="hero">
 */

const EVENT_SET = new Set<string>(EVENTS);
let lastPath: string | undefined;
let lastUrl: string | undefined;

/** One page_view per real navigation (first load included); a repeat of the same path is ignored. */
export function trackPageView(rawPath: string) {
  const path = reportPath(rawPath);
  if (typeof window === 'undefined' || path === lastPath) return;
  const referrer = lastUrl ?? (document.referrer ? stripUrl(document.referrer) : undefined);
  lastPath = path;
  lastUrl = location.origin + path;
  trackEvent('page_view', {
    page_location: location.origin + path,
    page_title: document.title,
    page_referrer: referrer,
    page_type: pageType(path),
  });
  trackLandingOnce(path);
}

/** The first page of a visit (tab session): where people land and where they came from. */
function trackLandingOnce(path: string) {
  try {
    if (sessionStorage.getItem('dac:landed')) return;
    sessionStorage.setItem('dac:landed', '1');
  } catch { /* storage blocked: still send once for this page load */ }
  const q = new URLSearchParams(location.search);
  let host = '(direct)';
  try { if (document.referrer) { const r = new URL(document.referrer).hostname; host = r === location.hostname ? '(internal)' : r; } } catch { /* bad referrer */ }
  trackEvent('landing_page_view', {
    landing_page: path,
    page_type: pageType(path),
    referrer_host: host,
    utm_source: q.get('utm_source'), utm_medium: q.get('utm_medium'), utm_campaign: q.get('utm_campaign'),
    utm_content: q.get('utm_content'), utm_term: q.get('utm_term'),
  });
}

/** Builds the parameters of a tracked element. Exported for tests. */
export function clickParams(el: HTMLElement): Params {
  const a = el.closest('a');
  const tag = el.tagName.toLowerCase();
  const text = el.dataset.trackText ?? (tag === 'a' || tag === 'button' || tag === 'summary' ? el.textContent ?? '' : '');
  return {
    element_id: el.dataset.trackId,
    element_text: text.replace(/\s+/g, ' ').trim().slice(0, 60) || undefined,
    element_type: tag,
    section: el.dataset.trackSection ?? (el.closest('[data-track-section]') as HTMLElement | null)?.dataset.trackSection,
    feature: el.dataset.trackFeature,
    destination: a ? destination(a) : undefined,
    interaction_type: 'click',
    // Learning hub context: fixed ids written in the page markup, never user content.
    article_slug: (el.closest('[data-article-slug]') as HTMLElement | null)?.dataset.articleSlug,
    content_section: el.dataset.trackContentSection ?? (el.closest('[data-content-section]') as HTMLElement | null)?.dataset.contentSection,
    cta_location: el.dataset.trackCtaLocation,
    category: el.dataset.trackCategory,
    diagram_type: el.dataset.trackDiagram,
  };
}

function destination(a: HTMLAnchorElement): string | undefined {
  const href = a.getAttribute('href');
  if (!href) return undefined;
  if (href.startsWith('#')) return href;
  try {
    const u = new URL(href, location.href);
    return u.origin === location.origin ? u.pathname : u.hostname;
  } catch { return undefined; }
}

function onClick(e: MouseEvent) {
  const target = e.target as Element | null;
  if (!target || typeof target.closest !== 'function') return;
  const marked = target.closest<HTMLElement>('[data-track]');
  if (marked) {
    const name = marked.dataset.track!;
    if (!EVENT_SET.has(name)) return;
    // <details>: count opening only (the click toggles it after this handler runs).
    if (marked.tagName === 'SUMMARY' && (marked.parentElement as HTMLDetailsElement | null)?.open) return;
    trackEvent(name as EventName, clickParams(marked));
    return;
  }
  const a = target.closest('a');
  if (!a || !a.getAttribute('href')) return;
  let u: URL;
  try { u = new URL(a.href, location.href); } catch { return; }
  if (!/^https?:$/.test(u.protocol)) return;
  const section = (a.closest('[data-track-section]') as HTMLElement | null)?.dataset.trackSection;
  if (u.origin !== location.origin) {
    trackEvent('outbound_link_click', { destination: u.hostname, element_type: 'a', section, interaction_type: 'click' });
  } else if (u.pathname !== location.pathname) {
    trackEvent('internal_navigation', { destination: u.pathname, element_type: 'a', section, interaction_type: 'click' });
  }
}

let installed = false;
/** Installs the click listener once per page (idempotent). Returns an uninstaller for tests. */
export function installClickTracking(): () => void {
  if (typeof document === 'undefined' || installed) return () => {};
  installed = true;
  document.addEventListener('click', onClick, { capture: true });
  return () => { document.removeEventListener('click', onClick, { capture: true }); installed = false; };
}

/** Test helper: forget the last page so the next trackPageView sends. */
export function resetPageTracking() { lastPath = undefined; lastUrl = undefined; }
