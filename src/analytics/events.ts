/**
 * Product analytics: one place that decides what is sent, and in what shape.
 *
 * Every event goes to the Tag Manager dataLayer as `{ event: name, ...params }` (or to gtag when
 * only a GA4 ID is configured). GTM forwards them to GA4 with one generic "GA4 event" tag; see
 * plan/docs/gtm-configuration.md. Nothing here reads diagram contents, code, prompts, file names,
 * typed text or personal data: parameters are limited to the allow-list below and sanitised.
 *
 * Debug: in development, or with ?analytics_debug=1 (remembered for the tab), each event is
 * printed to the console with its parameters and what happened to it.
 */

/** Every event the app sends. GA4 names: lowercase snake_case, at most 40 characters. */
export const EVENTS = [
  // acquisition
  'page_view', 'landing_page_view', 'internal_navigation', 'outbound_link_click', 'language_changed',
  // engagement (public pages)
  'primary_cta_clicked', 'secondary_cta_clicked', 'navigation_item_clicked', 'footer_link_clicked',
  'faq_opened', 'tutorial_opened', 'template_gallery_opened', 'template_card_clicked', 'diagram_type_clicked',
  // editor
  'editor_opened', 'editor_mode_changed', 'editor_tab_selected', 'editor_help_opened', 'editor_panel_opened',
  'theme_changed', 'tutorial_completed', 'tutorial_closed', 'command_palette_opened', 'layout_applied',
  // diagram
  'diagram_created', 'diagram_template_selected', 'diagram_imported', 'diagram_import_failed', 'diagram_duplicated',
  'diagram_deleted', 'diagram_opened', 'diagram_edited', 'diagram_node_added', 'diagram_node_removed',
  'diagram_edge_added', 'diagram_edge_removed', 'diagram_group_added', 'diagram_animated',
  'flow_created', 'flow_recording_started', 'flow_step_added', 'code_edited', 'undo_used',
  // export & share
  'export_dialog_opened', 'export_started', 'export_completed', 'export_failed',
  'share_button_clicked', 'share_link_created', 'share_link_copied', 'share_link_failed', 'shared_diagram_opened',
  // AI & repo import
  'ai_generator_opened', 'ai_generation_started', 'ai_generation_completed', 'ai_generation_failed',
  'ai_prompt_copied', 'ai_result_applied', 'repo_import_opened', 'repo_import_started', 'repo_import_completed', 'repo_import_failed',
  // learning hub (/learn)
  'learn_hub_viewed', 'article_viewed', 'article_scroll_depth', 'article_toc_clicked', 'article_diagram_interacted',
  'article_diagram_opened_in_editor', 'article_cta_clicked', 'related_article_clicked', 'article_search_used',
  // support, feedback (ads_toggled: legacy, kept for GTM)
  'support_clicked', 'support_link_clicked', 'feedback_opened', 'feedback_sent', 'ads_toggled', 'consent_updated',
] as const;
export type EventName = (typeof EVENTS)[number];
const EVENT_SET = new Set<string>(EVENTS);

/** The only parameter names that may leave the browser. */
export const PARAMS = [
  // click context (see plan/docs/analytics.md)
  'element_id', 'element_text', 'element_type', 'page_path', 'section', 'feature', 'destination', 'interaction_type',
  // page
  'page_location', 'page_title', 'page_referrer', 'page_type', 'locale', 'referrer_host',
  'landing_page', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  // product
  'source', 'mode', 'tab', 'format', 'template_id', 'template_category', 'diagram_type', 'node_kind', 'edge_style',
  'origin', 'method', 'status', 'error_type', 'provider', 'theme', 'step', 'speed', 'follow', 'use_ai',
  'count', 'node_count', 'edge_count', 'flow_count', 'step_count', 'duration_ms', 'size_kb', 'rounds', 'value',
  // learning hub: slugs and fixed ids only, never search text
  'article_slug', 'category', 'cta_location', 'content_section', 'percent_scrolled',
] as const;
export type ParamName = (typeof PARAMS)[number];
const PARAM_SET = new Set<string>(PARAMS);
export type Params = Partial<Record<ParamName, string | number | boolean | undefined | null>>;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const MAX_TEXT = 100;

/** Keep only allowed keys and safe values: short strings without e-mails, URLs reduced to origin + path. */
export function sanitizeParams(params: Params): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (!PARAM_SET.has(k) || v === undefined || v === null) continue;
    if (typeof v === 'number') { if (Number.isFinite(v)) out[k] = Math.round(v * 100) / 100; continue; }
    if (typeof v === 'boolean') { out[k] = v; continue; }
    let s = String(v).replace(/\s+/g, ' ').trim();
    if (!s) continue;
    if (EMAIL.test(s)) s = '[redacted]';
    if (/^https?:\/\//i.test(s)) s = stripUrl(s);
    out[k] = s.length > MAX_TEXT ? s.slice(0, MAX_TEXT) : s;
  }
  return out;
}

/** Origin + path only: drops query strings and fragments (share links carry the diagram there). */
export function stripUrl(url: string): string {
  try { const u = new URL(url); return u.origin + u.pathname; } catch { return url.split(/[?#]/)[0]; }
}

/** Pages whose address holds a secret (invitation links): analytics is not loaded there at all. */
export function isPrivatePath(path: string): boolean {
  return /^\/(invite|auth)(\/|$)/.test(path);
}

/** Addresses with ids (cloud projects) are reported without the id. */
export function reportPath(path: string): string {
  return path.replace(/^\/p\/[^/]+/, '/p/[id]').replace(/^\/invite\/[^/]+/, '/invite/[token]');
}

/** Kind of page, for grouping reports: landing, template, diagram_type, guide, legal, editor, other. */
export function pageType(path: string): string {
  const p = path.replace(/^\/es(?=\/|$)/, '') || '/';
  if (p === '/home') return 'landing';
  if (p === '/' || p === '/app') return 'editor';
  if (p === '/templates') return 'template_gallery';
  if (p.startsWith('/templates/')) return 'template';
  if (p === '/diagrams') return 'diagram_types';
  if (p.startsWith('/diagrams/')) return 'diagram_type';
  if (p === '/diagram-as-code') return 'guide';
  if (p === '/about') return 'about';
  if (p === '/learn') return 'learn_hub';
  if (p.startsWith('/learn/')) return 'learn_page';
  if (p === '/privacy' || p === '/terms') return 'legal';
  if (p.startsWith('/p/')) return 'public_project';
  if (p === '/admin') return 'admin';
  return 'other';
}

// ---- sending ---------------------------------------------------------------------------------

export type Sink = (name: string, params: Record<string, string | number | boolean>) => 'sent' | 'no-tag';
let sink: Sink | undefined;
/** ga.ts installs the real sender (dataLayer or gtag); tests install their own. */
export function setSink(s: Sink | undefined) { sink = s; }

const DEDUPE_MS = 800;
const recent = new Map<string, number>();

export function debugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (new URLSearchParams(location.search).get('analytics_debug') === '1') sessionStorage.setItem('dac:analytics-debug', '1');
    if (sessionStorage.getItem('dac:analytics-debug') === '1') return true;
  } catch { /* storage blocked */ }
  return process.env.NODE_ENV === 'development';
}

export type TrackStatus = 'sent' | 'no-tag' | 'duplicate' | 'unknown-event' | 'server';

/**
 * Send one product event. Identical events (same name and parameters) within 0.8 s are dropped:
 * React Strict Mode, double clicks and re-renders must not double-count.
 */
export function trackEvent(name: EventName, params: Params = {}): TrackStatus {
  if (typeof window === 'undefined') return 'server';
  if (!EVENT_SET.has(name)) { log(name, params, 'unknown-event'); return 'unknown-event'; }
  const clean = sanitizeParams({ page_path: reportPath(location.pathname), locale: document.documentElement.lang || undefined, ...params });
  const key = name + JSON.stringify(clean);
  const now = Date.now();
  const last = recent.get(key);
  if (last !== undefined && now - last < DEDUPE_MS) { log(name, clean, 'duplicate'); return 'duplicate'; }
  recent.set(key, now);
  if (recent.size > 200) for (const [k, t] of recent) if (now - t > DEDUPE_MS) recent.delete(k);
  const status = sink ? sink(name, clean) : 'no-tag';
  log(name, clean, status);
  return status;
}

/** Same as trackEvent, but only the first time per browser tab (e.g. "first edit of this diagram"). */
export function trackOnce(onceKey: string, name: EventName, params: Params = {}) {
  if (typeof window === 'undefined') return;
  const k = `dac:once:${onceKey}`;
  try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch { /* fall through: send */ }
  trackEvent(name, params);
}

function log(name: string, params: Params, status: string) {
  if (!debugEnabled()) return;
  console.debug(`%c[analytics] ${name}`, 'color:#6366f1;font-weight:600', params, `→ ${status}`);
}

/** Buckets for counts, so reports group nicely and no exact sizes leak: 0, 1-5, 6-15, 16-50, 51+. */
export function bucket(n: number): string {
  return n <= 0 ? '0' : n <= 5 ? '1-5' : n <= 15 ? '6-15' : n <= 50 ? '16-50' : '51+';
}
