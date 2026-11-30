/**
 * useSheetDrag: pull a sheet down to put it away. The sheet follows the finger (only downwards),
 * and on release it either goes (pulled past a share of its height, or flicked) or settles back.
 * The pull is written as `--<prefix>-drag` (px) and `data-dragging` on the root, never through
 * React state, so dragging does not re-render.
 * Docs: https://airflib.com/docs/lib#use-sheet-drag
 */
"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
} from "react";

/** Movement before a press turns into a drag, so taps on inputs and rows stay taps. */
const DRAG_START_PX = 8;
/** Pulled further than this share of the sheet's height, it goes. */
const DISMISS_SHARE = 0.3;
/** Or flicked down faster than this, in px per ms. */
const DISMISS_SPEED_PX_PER_MS = 0.5;

export interface UseSheetDragOptions {
  /** Class prefix of the block: the custom property is `--<prefix>-drag`. */
  prefix: string;
  /** The block's root: where the pull is written. */
  rootRef: RefObject<HTMLElement | null>;
  /** The sheet that moves: its height sets how far is far enough. */
  sheetRef: RefObject<HTMLElement | null>;
  /** Off while the sheet is closed, or presented some other way. */
  enabled: boolean;
  onDismiss: () => void;
}

/** Spread on the part of the sheet you pull by: `{ onPointerDown }`. */
export function useSheetDrag({
  prefix,
  rootRef,
  sheetRef,
  enabled,
  onDismiss,
}: UseSheetDragOptions) {
  const stopRef = useRef<(() => void) | null>(null);
  const live = useRef({ onDismiss });
  useEffect(() => {
    live.current = { onDismiss };
  });
  // A pull still going when the sheet unmounts must not leave listeners behind.
  useEffect(() => () => stopRef.current?.(), []);

  const write = (distance: number | null) => {
    const root = rootRef.current;
    if (!root) return;
    root.style.setProperty(`--${prefix}-drag`, `${String(distance ?? 0)}px`);
    if (distance === null) delete root.dataset.dragging;
    else root.dataset.dragging = "";
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    // One finger pulls; a second one never takes over the gesture.
    if (!enabled || event.button !== 0 || !event.isPrimary) return;
    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    const startY = event.clientY;
    let lastY = startY;
    let lastAt = event.timeStamp;
    let speed = 0;
    let dragging = false;

    // The finger may leave the handle on its first move, so the rest of the pull is followed on the window.
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const distance = Math.max(0, moveEvent.clientY - startY);
      if (!dragging && distance < DRAG_START_PX) return;
      if (!dragging) {
        dragging = true;
        // Captured only once it is a drag, so a tap on a field or button inside stays that element's.
        handle.setPointerCapture(pointerId);
      }
      speed = (moveEvent.clientY - lastY) / Math.max(1, moveEvent.timeStamp - lastAt);
      lastY = moveEvent.clientY;
      lastAt = moveEvent.timeStamp;
      write(distance);
    };
    // Cancelled (scrolling or a call took over) or released outside the document: no real release
    // comes, so the sheet goes back to rest instead of deciding anything.
    const rest = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      stop();
      if (dragging) write(null);
    };
    const release = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      stop();
      if (!dragging) return;
      const distance = Math.max(0, upEvent.clientY - startY);
      const height = sheetRef.current?.offsetHeight ?? 0;
      // Releasing clears the pull either way: CSS then carries the sheet away, or back, from where it is.
      write(null);
      if (distance > height * DISMISS_SHARE || speed > DISMISS_SPEED_PX_PER_MS) {
        live.current.onDismiss();
      }
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", rest);
      handle.removeEventListener("lostpointercapture", rest);
      stopRef.current = null;
    };

    stopRef.current?.();
    stopRef.current = stop;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", rest);
    handle.addEventListener("lostpointercapture", rest);
  };

  return { onPointerDown };
}
