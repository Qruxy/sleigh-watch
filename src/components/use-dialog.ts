'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Keeps keyboard focus inside an open dialog (Tab and Shift+Tab wrap around),
 * and gives focus back to whatever opened it when the dialog closes.
 *
 * The opener is read while the dialog is rendering for the first time, before
 * React commits it: a button inside the dialog that focuses itself on mount
 * (autoFocus or a ref callback) runs before any effect, so reading
 * document.activeElement in the effect would record that button instead.
 */
export function useDialogFocus(ref: RefObject<HTMLElement>, open: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    const el = document.activeElement;
    opener.current = el instanceof HTMLElement && el !== document.body ? el : null;
  }
  wasOpen.current = open;

  useEffect(() => {
    if (!open) return;
    const back = opener.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!ref.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Back to the control that opened the dialog, if it is still on the page and not inside the dialog itself.
      if (back && back.isConnected && !ref.current?.contains(back)) back.focus({ preventScroll: true });
    };
  }, [ref, open]);
}
