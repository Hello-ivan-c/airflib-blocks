/**
 * Hold to confirm: a button that does its thing only once it has been held down long enough.
 * Pressed, it sinks; held, a ring runs round its edge while what is written on it sinks deeper;
 * let go early and the ring runs back. Full, it confirms: its outline draws into a point as its
 * words shrink away, and a second later it comes back for the next time. Space or Enter held does the same.
 * Docs: https://airflib.com/components/hold-to-confirm
 */
"use client";

import { type RefObject, useId, useLayoutEffect, useRef, useState } from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { edgePath } from "../../lib/edge-path";
import { type HoldPhase, TICKS, useHoldCharge } from "../../lib/use-hold-charge";
import { useMergedRef } from "../../lib/use-merged-ref";
import { useSound } from "../../lib/use-sound";
import type { HoldToConfirmProps } from "./hold-to-confirm.types";
import "./hold-to-confirm.css";

// ── Constants ─────────────────────────────

const HOLD_MS = 1500;
/** A finger that slides this far off the button, in px, has given up the hold. */
const SLIP_PX = 24;
/** What each haptic strength sounds like: light is airy and quiet, heavy fuller and lower. */
const STRENGTH_SOUND = {
  light: { muffle: 0.05, playbackRate: 1.2, durationMs: 7, gain: 0.14 },
  soft: { muffle: 0.3, playbackRate: 1.05, durationMs: 9, gain: 0.17 },
  medium: { muffle: 0.2, playbackRate: 1, durationMs: 9, gain: 0.22 },
  heavy: { muffle: 0.32, playbackRate: 0.9, durationMs: 10, gain: 0.27 },
} as const;
/** Width of the ring's line, in px: it is drawn inside the edge by half of it. */
const RING_WIDTH_PX = 1.5;
/** The press, as Daytriply's medium impact. */
const PRESS_SOUND = STRENGTH_SOUND.medium;
/** Confirmed: one firm click, the button snapping into place. */
const CLICK_SOUND = { on: true, gain: 0.7 } as const;
const LET_GO_SOUND = { cancel: 0.2, durationMs: 10, gain: 0.4 } as const;

// ── Component ─────────────────────────────

export function HoldToConfirm({
  children = "Hold to confirm",
  icon,
  onConfirm,
  holdMs = HOLD_MS,
  filled = true,
  tone = "light",
  radius,
  sound = true,
  disabled,
  className,
  style,
  ref,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  onClick,
  onContextMenu,
  ...rest
}: HoldToConfirmProps) {
  const rootRef = useRef<HTMLButtonElement>(null);
  const mergedRef = useMergedRef(rootRef, ref);
  const id = useId();
  const [phase, setPhase] = useState<HoldPhase>("rest");
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playPress = useSound("tap", PRESS_SOUND);
  const playTick = useSound("tap");
  const playLetGo = useSound("tap-cancel", LET_GO_SOUND);
  const playClick = useSound("switch", CLICK_SOUND);
  /** Space or Enter is holding it: the click the key makes after is not a second press. */
  const keyed = useRef(false);
  const hold = useHoldCharge(rootRef, {
    property: "--hold-to-confirm-progress",
    holdMs,
    tick: (index) => {
      if (!sound) return;
      if (index < 0) {
        playPress();
        return;
      }
      const tick = TICKS[index];
      if (tick) playTick(STRENGTH_SOUND[tick.strength]);
    },
    letGo: () => {
      if (sound) playLetGo();
    },
    // It snaps into place: one firm click, with the detent the CSS plays.
    done: () => {
      if (sound) playClick();
      onConfirm?.();
    },
    onPhase: setPhase,
  });

  const edge = useEdgePath(rootRef, `${String(radius)}:${String(filled)}`);

  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined
      ? {}
      : { "--hold-to-confirm-radius": `${String(radius)}px` }),
  };

  return (
    <button
      {...rest}
      ref={mergedRef}
      type="button"
      disabled={disabled}
      className={className ? `hold-to-confirm ${className}` : "hold-to-confirm"}
      style={rootStyle}
      data-filled={filled}
      data-tone={tone}
      data-state={phase}
      // Named by its words alone: the hints below are read as its description and its news.
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-hint`}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        // Kept while the finger wanders a little, so a hold is not lost to a slight slide.
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // A pointer the browser no longer knows (a scripted one) cannot be captured.
        }
        hold.start();
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        const box = event.currentTarget.getBoundingClientRect();
        const off =
          event.clientX < box.left - SLIP_PX ||
          event.clientX > box.right + SLIP_PX ||
          event.clientY < box.top - SLIP_PX ||
          event.clientY > box.bottom + SLIP_PX;
        if (off) hold.release();
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        hold.release();
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        hold.release();
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Escape") {
          hold.release();
          return;
        }
        if (event.key !== " " && event.key !== "Enter") return;
        // Enter would click at once and Space would scroll: the key is the hold instead.
        event.preventDefault();
        keyed.current = true;
        if (!event.repeat) hold.start();
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event);
        if (event.key !== " " && event.key !== "Enter") return;
        hold.release();
        // The key's own click comes after this; it is the same press, so it is let by.
        window.setTimeout(() => {
          keyed.current = false;
        });
      }}
      onBlur={(event) => {
        onBlur?.(event);
        hold.release();
      }}
      onClick={(event) => {
        onClick?.(event);
        // A screen reader's activation is a click with no pointer and no key held: the person
        // meant it, and holding is not theirs to do, so it confirms at once.
        if (event.defaultPrevented || event.detail !== 0 || keyed.current) return;
        hold.confirm();
      }}
      onContextMenu={(event) => {
        onContextMenu?.(event);
        // A long touch opens the menu on Android and Windows; here it is the hold.
        event.preventDefault();
      }}
    >
      {/* The plate and the ring are its outline; the content, what is written on it. Confirmed,
          the outline draws into a point and the content shrinks away, each on its own. */}
      <span className="hold-to-confirm__plate" aria-hidden="true" />
      <svg className="hold-to-confirm__ring" aria-hidden="true">
        <path className="hold-to-confirm__track" d={edge} />
        <path className="hold-to-confirm__fill" d={edge} pathLength={1} />
      </svg>
      <span className="hold-to-confirm__content">
        {icon === undefined ? null : (
          <span className="hold-to-confirm__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span id={`${id}-label`} className="hold-to-confirm__label">
          {children}
        </span>
      </span>
      <span id={`${id}-hint`} className="hold-to-confirm__hint">
        Press and hold
      </span>
      <span className="hold-to-confirm__hint" role="status">
        {phase === "done" ? "Confirmed" : ""}
      </span>
    </button>
  );
}

// ── Internals ─────────────────────────────

/**
 * The ring's path round the button's edge (lib/edge-path), `--hold-to-confirm-ring-inset` inside
 * it (inside a fill, so it shows on any page) plus half its own width. Measured from the button's
 * layout box and corner, untouched by the press, and again when it resizes or its look changes.
 */
function useEdgePath(
  rootRef: RefObject<HTMLButtonElement | null>,
  /** Its corner and fill: a new one changes no size, so it is measured again for it. */
  look: string,
): string {
  const [path, setPath] = useState("");
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const measure = (): void => {
      setPath(
        edgePath({
          width: root.offsetWidth,
          height: root.offsetHeight,
          radius: Number.parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0,
          inset:
            (Number.parseFloat(
              getComputedStyle(root).getPropertyValue("--hold-to-confirm-ring-inset"),
            ) || 0) +
            RING_WIDTH_PX / 2,
        }),
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => {
      observer.disconnect();
    };
  }, [rootRef, look]);
  return path;
}
