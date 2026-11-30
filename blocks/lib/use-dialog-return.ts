/**
 * useDialogReturn: what every screen that opens over the page owes the keyboard. Escape puts it
 * away, and once it closes, focus goes back to whatever had it before it opened (the field that
 * opened it), instead of falling to the top of the page. It takes Escape only while it has focus
 * or is what you see, and only once: one open under another dialog, scrolled off, or kept open by
 * its owner leaves the key to the page. The Escape it uses is marked handled (`defaultPrevented`),
 * so an outer layer can leave it alone.
 * Docs: https://airflib.com/docs/lib#use-dialog-return
 */
"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

import { useStableCallback } from "./use-stable-callback";

export interface UseDialogReturnOptions {
  open: boolean;
  /** The screen's root: focus is handed back only if it was still inside it. */
  rootRef: RefObject<HTMLElement | null>;
  /** Escape was pressed while open. */
  onEscape: () => void;
}

export function useDialogReturn({
  open,
  rootRef,
  onEscape,
}: UseDialogReturnOptions): void {
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(open);
  const escape = useStableCallback(onEscape);

  // While closed, remember what has focus. Read at the moment of opening it can be gone already:
  // an opener that hides as its screen opens loses focus before any effect could read it.
  useEffect(() => {
    if (open) return;
    const remember = (target: EventTarget | null) => {
      if (target instanceof HTMLElement && target !== document.body) {
        opener.current = target;
      }
    };
    remember(document.activeElement);
    const onFocusIn = (event: FocusEvent) => {
      remember(event.target);
    };
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  // Opening, the opener may still hold focus: take it, in case no focus event told us. Closed,
  // focus goes back, unless the person has already moved it somewhere else on the page.
  useLayoutEffect(() => {
    const opening = !wasOpen.current && open;
    const closing = wasOpen.current && !open;
    wasOpen.current = open;
    const active = document.activeElement;
    if (opening && active instanceof HTMLElement && active !== document.body) {
      if (!(rootRef.current?.contains(active) ?? false)) opener.current = active;
    }
    if (!closing) return;
    const back = opener.current;
    const stranded =
      active === document.body || (rootRef.current?.contains(active) ?? false);
    if (back?.isConnected && stranded) back.focus({ preventScroll: true });
  }, [open, rootRef]);

  useEffect(() => {
    if (!open) return;
    let asked = false;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Asked to close and kept open by its owner: the key is the page's, never trapped here.
      if (asked) return;
      const root = rootRef.current;
      if (root && !root.contains(document.activeElement) && !isOnTop(root)) return;
      asked = true;
      event.preventDefault();
      escape();
    };
    // Capture runs before the page's own Escape handlers, which can then see it was used up here.
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, rootRef, escape]);
}

// ── Internals ─────────────────────────────

/** Whether the screen is what you see: nothing over the middle of what shows of it, and not inert. */
function isOnTop(root: HTMLElement): boolean {
  if (root.closest("[inert]")) return false;
  const box = root.getBoundingClientRect();
  // No box of its own to look at (its parts lay themselves out): it cannot be told to be covered.
  if (box.width === 0 || box.height === 0) return true;
  const left = Math.max(0, box.left);
  const right = Math.min(window.innerWidth, box.right);
  const top = Math.max(0, box.top);
  const bottom = Math.min(window.innerHeight, box.bottom);
  if (left >= right || top >= bottom) return false;
  return root.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
}
