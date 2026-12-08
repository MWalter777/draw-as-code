'use client';
import { useEffect, useRef, type RefObject } from 'react';

/** Open dialogs, innermost last: only the top one reacts to Escape and Tab. */
const stack: HTMLElement[] = [];
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';
const visible = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const focusables = (node: HTMLElement) => [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);

/**
 * Keyboard behaviour of a modal dialog (WAI-ARIA dialog pattern):
 * - on open, focus moves into the dialog (an `autoFocus` element wins; otherwise the first
 *   control that is not the close button, marked `data-dialog-close`);
 * - Tab and Shift+Tab cycle inside it;
 * - Escape closes only the innermost open dialog, and does not reach the studio's shortcuts;
 * - on close, focus returns to the element that opened it.
 * The dialog element needs `tabIndex={-1}` so it can hold focus when it has no controls.
 */
export function useDialog(ref: RefObject<HTMLElement | null>, onClose?: () => void, active = true) {
  const close = useRef(onClose);
  close.current = onClose;
  // Captured while rendering the opening state: by the time effects run, an `autoFocus`
  // field inside the dialog already has focus and the opener would be lost.
  const opener = useRef<HTMLElement | null>(null);
  const wasActive = useRef(false);
  if (active !== wasActive.current) {
    wasActive.current = active;
    if (active && typeof document !== 'undefined') opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    const from = opener.current && !node.contains(opener.current) ? opener.current : null;
    stack.push(node);
    if (!node.contains(document.activeElement)) {
      const items = focusables(node);
      (items.find((el) => !el.hasAttribute('data-dialog-close')) ?? items[0] ?? node).focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== node) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (close.current) { e.preventDefault(); close.current(); }
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables(node);
      if (items.length === 0) { e.preventDefault(); node.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const a = document.activeElement;
      if (e.shiftKey && (a === first || a === node || !node.contains(a))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !node.contains(a))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      const i = stack.lastIndexOf(node);
      if (i >= 0) stack.splice(i, 1);
      const a = document.activeElement;
      if (from?.isConnected && (!a || a === document.body || node.contains(a) || !a.isConnected)) from.focus({ preventScroll: true });
    };
  }, [active, ref]);
}
