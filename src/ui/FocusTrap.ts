import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Stack of active dialog Escape handlers so nested or sequential overlays
 * only close the topmost dialog on Escape (never double-closing underlying modals).
 */
const escapeStack: Array<() => void> = [];
let escapeListenerBound = false;

function onGlobalEscape(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || escapeStack.length === 0) return;
  const top = escapeStack[escapeStack.length - 1];
  e.stopImmediatePropagation();
  e.preventDefault();
  top();
}

function pushEscapeHandler(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (!escapeListenerBound) {
    window.addEventListener('keydown', onGlobalEscape, true);
    escapeListenerBound = true;
  }
  escapeStack.push(handler);
  return () => {
    const idx = escapeStack.lastIndexOf(handler);
    if (idx !== -1) escapeStack.splice(idx, 1);
  };
}

/**
 * Traps Tab/Shift+Tab focus inside `containerRef`, restores focus to the trigger element
 * on close, and registers a LIFO Escape handler so only the topmost dialog closes.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  active: boolean,
  onClose?: () => void
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const container = containerRef.current;

    const getFocusables = (): HTMLElement[] => {
      if (!container) return [];
      return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
    };

    // Move focus into dialog if focus is still outside
    if (container && !container.contains(document.activeElement)) {
      const first = getFocusables()[0] ?? container;
      first.focus({ preventScroll: true });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !container) return;
      const items = getFocusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (e.shiftKey) {
        if (current === first || !container.contains(current)) {
          e.preventDefault();
          last.focus();
        }
      } else if (current === last || !container.contains(current)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const popEscape = onCloseRef.current
      ? pushEscapeHandler(() => onCloseRef.current?.())
      : () => {};

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      popEscape();
      if (prevFocused && document.contains(prevFocused)) {
        prevFocused.focus({ preventScroll: true });
      }
    };
  }, [active, containerRef]);
}
