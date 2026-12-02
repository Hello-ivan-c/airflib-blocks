/**
 * useCling: the springs of a button that clings to the field beside it (lib/cling-shape). It parts
 * from the field as a drop does, past its size and back, and runs back into it as it goes; pressed it swells, flattens and runs into the field; let go it
 * pulls off and settles, carrying on from wherever it was. Each frame writes the button's `scale`
 * and the neck's `clip-path` to the elements; React renders none of it. Reduced motion keeps it
 * still.
 * Docs: https://airflib.com/docs/lib#use-cling
 */
"use client";

import { type RefObject, useEffect, useMemo } from "react";

import { clingPath, giveAt, givenPane } from "./cling-shape";
import { type Motion, spring, type Spring } from "./spring";
import { useReducedMotion } from "./use-reduced-motion";

// ── Constants ─────────────────────────────

/** Out with the finger: quick, barely past. */
const HELD: Spring = { stiffness: 520, damping: 30 };
/** Let go: it pulls off, passes its size and settles. */
const FREE: Spring = { stiffness: 230, damping: 12 };
const COMES: Spring = { stiffness: 190, damping: 13 };
const GOES: Spring = { stiffness: 520, damping: 46 };
/** The shortest hold, however short the tap: long enough to see the two run together. */
const HOLD_MS = 150;
const STEPS_PER_S = 240;
const STEP_S = 1 / STEPS_PER_S;
const FRAME_MAX_S = 0.064;
const MS = 1000;
const STILL = 0.001;
const STILL_SPEED = 0.01;
const AWAY = -1;
const APART = "inset(50%)";
const PERCENT = 100;

export interface ClingParts {
  /** The field it clings to, and the button; both in one positioned parent. */
  field: RefObject<HTMLElement | null>;
  button: RefObject<HTMLElement | null>;
  /** The fill the neck is cut from: under both, reaching past their parent the same on every side. */
  neck: RefObject<HTMLElement | null>;
}

export interface Cling {
  press: () => void;
  release: () => void;
  /** Pressed by a key: held a moment, then let go. */
  tap: () => void;
}

// ── Hook ──────────────────────────────────

export function useCling(parts: ClingParts, shown: boolean): Cling {
  const { field, button, neck } = parts;
  const still = useReducedMotion();
  const motion = useMemo(
    () => createCling({ field, button, neck }, still),
    [field, button, neck, still],
  );
  useEffect(() => motion.stop, [motion]);
  useEffect(() => {
    motion.show(shown);
  }, [motion, shown]);
  return motion;
}

// ── Internals ─────────────────────────────

function createCling(
  parts: ClingParts,
  still: boolean,
): Cling & { show: (shown: boolean) => void; stop: () => void } {
  const press: Motion = { value: 0, speed: 0 };
  const here: Motion = { value: AWAY, speed: 0 };
  let shown = false;
  let held = false;
  let letGo = false;
  let sinceMs = 0;
  let frame = 0;
  let last = 0;

  const tick = (now: number) => {
    frame = 0;
    if (held && letGo && now - sinceMs >= HOLD_MS) held = false;
    const pressTo = held ? 1 : 0;
    const hereTo = shown ? 0 : AWAY;
    for (let left = Math.min((now - last) / MS, FRAME_MAX_S); left > 0; left -= STEP_S) {
      const step = Math.min(left, STEP_S);
      spring(press, pressTo, held ? HELD : FREE, step);
      spring(here, hereTo, shown ? COMES : GOES, step);
    }
    last = now;
    const rests = !held && settled(press, pressTo) && settled(here, hereTo);
    if (rests) {
      press.value = pressTo;
      here.value = hereTo;
      press.speed = 0;
      here.speed = 0;
    }
    paint(parts, press.value, here, rests);
    if (!rests) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (still || frame !== 0) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const hold = () => {
    held = true;
    letGo = false;
    sinceMs = performance.now();
    wake();
  };
  const release = () => {
    if (held) letGo = true;
  };

  return {
    press: hold,
    release,
    tap() {
      hold();
      release();
    },
    show(next: boolean) {
      shown = next;
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      parts.button.current?.style.removeProperty("scale");
      parts.neck.current?.style.removeProperty("clip-path");
    },
  };
}

function settled(motion: Motion, to: number): boolean {
  return Math.abs(motion.value - to) < STILL && Math.abs(motion.speed) < STILL_SPEED;
}

function paint(parts: ClingParts, press: number, here: Motion, rests: boolean): void {
  const field = parts.field.current;
  const button = parts.button.current;
  const neck = parts.neck.current;
  if (!field || !button || !neck) return;
  if (rests) {
    button.style.removeProperty("scale");
    neck.style.removeProperty("clip-path");
    return;
  }
  const give = giveAt(press, here.value, here.speed);
  button.style.setProperty("scale", `${String(give.x)} ${String(give.y)}`);
  // Layout boxes, in the block's own px: no scale or zoom above is in them.
  const [left, top] = [-neck.offsetLeft, -neck.offsetTop];
  const path = clingPath(
    {
      x: left + field.offsetLeft,
      y: top + field.offsetTop,
      width: field.offsetWidth,
      height: field.offsetHeight,
      radius: cornerPx(field),
    },
    givenPane(
      {
        x: left + button.offsetLeft,
        y: top + button.offsetTop,
        width: button.offsetWidth,
        height: button.offsetHeight,
        radius: cornerPx(button),
      },
      give,
    ),
    give.gravity,
    { width: neck.offsetWidth, height: neck.offsetHeight },
  );
  neck.style.setProperty("clip-path", path ? `path(evenodd, "${path}")` : APART);
}

/** The element's corner in px; a share of its size (`50%`) is taken of its width. */
function cornerPx(element: HTMLElement): number {
  const corner = getComputedStyle(element).borderTopLeftRadius;
  const size = Number.parseFloat(corner) || 0;
  return corner.endsWith("%") ? (element.offsetWidth * size) / PERCENT : size;
}
