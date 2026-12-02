/**
 * Input's leading icon in its room, which folds open and shut by the icon's own width: the part
 * measures that width and hands it to the CSS.
 * Docs: https://airflib.com/components/input
 */
"use client";

import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";

// ── Constants ─────────────────────────────

const PREFIX = "input";

// ── Part ──────────────────────────────────

interface InputLeadingProps {
  /** The icon given, or the one taken away while its room folds shut. */
  icon: ReactNode;
  leaving: boolean;
  /** Only an icon switched on folds in: one there from the first frame is simply there. */
  arriving: boolean;
}

export function InputLeading({ icon, leaving, arriving }: InputLeadingProps) {
  const roomRef = useRef<HTMLSpanElement>(null);
  useLeadingWidth(roomRef);

  return (
    // Taken away, the icon stays a moment to fold its room shut as it fades.
    <span
      ref={roomRef}
      className={`${PREFIX}__leading`}
      data-leaving={leaving ? "" : undefined}
      data-arriving={arriving ? "" : undefined}
    >
      <span className={`${PREFIX}__leading-icon`}>{icon}</span>
    </span>
  );
}

// ── Internals ─────────────────────────────

/**
 * The icon's own width, as `--input-leading-width` on its room: the room folds open and shut by
 * that width (a column in fractions keeps a shrink-to-fit box at full width until the very end).
 */
function useLeadingWidth(roomRef: RefObject<HTMLSpanElement | null>) {
  useLayoutEffect(() => {
    const room = roomRef.current;
    const icon = room?.firstElementChild;
    if (!room || !(icon instanceof HTMLElement)) return undefined;
    const measure = () => {
      room.style.setProperty(
        `--${PREFIX}-leading-width`,
        `${String(icon.offsetWidth)}px`,
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(icon);
    return () => {
      observer.disconnect();
    };
  }, [roomRef]);
}
