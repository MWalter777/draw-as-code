import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { Boundary } from '../src/components/errors/Boundary';
import { NotFoundView } from '../src/components/errors/NotFoundView';
import { RouteErrorView } from '../src/components/errors/RouteErrorView';
import { useFeedback } from '../src/components/FeedbackDialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const render = (el: ReactNode) => act(() => { root.render(el); });
const q = (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  // React logs caught errors; keep the test output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  useFeedback.setState({ open: false, prefill: null });
});

let broken = true;
function Flaky() {
  if (broken) throw new Error('boom');
  return createElement('p', { 'data-testid': 'ok' }, 'fine');
}

describe('Boundary', () => {
  it('shows a small fallback instead of crashing, and Try again re-renders the part', () => {
    broken = true;
    render(createElement('div', null, createElement('span', { 'data-testid': 'sibling' }, 'still here'), createElement(Boundary, { name: 'test panel', children: createElement(Flaky) })));
    expect(q('boundary-fallback')).not.toBeNull();
    expect(q('sibling')?.textContent).toBe('still here'); // the rest of the page survives
    broken = false;
    act(() => q('boundary-retry')!.click());
    expect(q('ok')?.textContent).toBe('fine');
  });

  it('uses a custom fallback, and a modal fallback can close the dialog', () => {
    broken = true;
    render(createElement(Boundary, { name: 'x', fallback: createElement('i', { 'data-testid': 'custom' }), children: createElement(Flaky) }));
    expect(q('custom')).not.toBeNull();
    const onClose = vi.fn();
    render(createElement(Boundary, { key: 'm', name: 'dialog', variant: 'modal', onClose, children: createElement(Flaky) }));
    expect(host.querySelector('[role="dialog"]')).not.toBeNull();
    act(() => (Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.includes('Close')) as HTMLElement).click());
    expect(onClose).toHaveBeenCalled();
  });
});

describe('error pages', () => {
  it('404 links back into the site and to popular templates', () => {
    const en = renderToStaticMarkup(createElement(NotFoundView, { locale: 'en', offerSpanish: true }));
    expect(en).toContain('This page took a wrong turn');
    expect(en).toContain('href="/app"');
    expect(en).toContain('href="/templates/microservices"');
    expect(en).toContain('href="/es/home"');
    expect(en).toContain('href="/home"');
    const es = renderToStaticMarkup(createElement(NotFoundView, { locale: 'es' }));
    expect(es).toContain('Esta página tomó un camino equivocado');
    expect(es).toContain('/app?template=saga&amp;lang=es');
    expect(es).not.toContain('data-testid="nf-es"');
  });

  it('route error: Try again calls reset, Report opens prefilled feedback', () => {
    const reset = vi.fn();
    const error = Object.assign(new Error('bad state'), { digest: 'abc123' });
    render(createElement(RouteErrorView, { error, reset, locale: 'en' }));
    expect(q('error-title')?.textContent).toBe('Something went wrong');
    expect(q('error-digest')?.textContent).toContain('abc123');
    act(() => q('error-retry')!.click());
    expect(reset).toHaveBeenCalled();
    act(() => q('error-report')!.click());
    const { open, prefill } = useFeedback.getState();
    expect(open).toBe(true);
    expect(prefill?.kind).toBe('bug');
    expect(prefill?.message).toContain('abc123');
    expect((q('fb-message') as HTMLTextAreaElement).value).toContain('abc123');
  });

  it('studio error offers a blank diagram', () => {
    render(createElement(RouteErrorView, { error: new Error('x'), reset: () => {}, locale: 'es', studio: true }));
    expect(q('error-title')?.textContent).toBe('El estudio tuvo un error inesperado');
    expect(q('error-blank')?.getAttribute('href')).toBe('/app?new=1&lang=es');
  });
});

describe('feedback dialog', () => {
  it('ignores a click event passed as a prefill', () => {
    useFeedback.getState().openDialog(new MouseEvent('click') as unknown as never);
    expect(useFeedback.getState().prefill).toBeNull();
  });
});
