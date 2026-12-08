/**
 * pressWaves: a press on a block, read for the mosaic (lib/mosaic-run): the tap the moment it goes
 * down, then, while it is held, a steady source of waves wherever the pointer is now, until it is
 * lifted, cancelled or leaves the block. Nothing is dragged, so the pointer is not captured:
 * leaving ends the press. Extra fingers are ignored.
 * Docs: https://airflib.com/docs/lib#mosaic-press
 */

export interface PressWaves {
  /** Whether a press may make waves now. */
  allowed: () => boolean;
  /** A tap at this point on the page, in client px. */
  tap: (clientX: number, clientY: number) => void;
  /** Held here, in client px: called as it goes down and each time it moves. */
  hold: (clientX: number, clientY: number) => void;
  /** Let go. */
  release: () => void;
}

/** Listens on `root`; returns what stops it. */
export function pressWaves(
  root: HTMLElement,
  { allowed, tap, hold, release }: PressWaves,
): () => void {
  let held = false;

  const down = (event: PointerEvent) => {
    if (!event.isPrimary || !allowed()) return;
    held = true;
    tap(event.clientX, event.clientY);
    hold(event.clientX, event.clientY);
  };
  const move = (event: PointerEvent) => {
    if (held && event.isPrimary) hold(event.clientX, event.clientY);
  };
  const up = (event: PointerEvent) => {
    if (!held || !event.isPrimary) return;
    held = false;
    release();
  };

  root.addEventListener("pointerdown", down);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", up);
  root.addEventListener("pointercancel", up);
  root.addEventListener("pointerleave", up);
  return () => {
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", up);
    root.removeEventListener("pointercancel", up);
    root.removeEventListener("pointerleave", up);
  };
}
