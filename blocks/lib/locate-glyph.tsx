/**
 * locateGlyph: the "where am I" icon, in three phases (`data-phase`).
 * - `idle`: a location arrow, pointing up and to the right.
 * - `locating`: it rocks to and fro like a balance, in long, even swings about its resting direction.
 * - `found`: as if a magnet below pulled it, it swings down, runs a little past by its own weight,
 *   comes back to point straight down, at the person holding the screen, and its notched tail
 *   rounds into a map pin's head.
 * Back to `idle`: the pin drops, turning back into the arrow on the way, and the arrow swings home,
 * rocking a little before it settles.
 * All of it is physics in one frame loop, written straight to the DOM: a change of phase carries on
 * from the current position and speed, never from a fixed start. `LocateIcon` is the same arrow,
 * still, for a button that only offers to locate. The arrow and the pin are one
 * outline with the same points, so the change is a true morph. Each block styles the parts:
 * `__locate-glyph` (`data-filled` for the solid look) and `__locate-shape`.
 * Docs: https://airflib.com/docs/lib#locate-glyph
 */
"use client";

import { useEffect, useRef } from "react";

import { type Motion, pendulum, type Spring, spring } from "./spring";
import type { LocatePhase } from "./use-locate";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * Both outlines start at the bottom tip and run clockwise in four cubic segments, so every number
 * in one has a partner in the other. The arrow's sides are straight (control points on the line);
 * its notched tail is the segment pair that rounds into the pin's head. The arrow is drawn with its
 * centre of mass on the box's middle, so it turns about itself and sits centred at any angle.
 */
const ARROW =
  "M12 21.7C9.83 16.2 7.67 10.7 5.5 5.2C7.67 6.47 9.83 7.73 12 9C14.17 7.73 16.33 6.47 18.5 5.2C16.33 10.7 14.17 16.2 12 21.7Z";
const PIN =
  "M12 21C10.4 19.4 5.5 14.6 5.5 9.5C5.5 5.9 8.4 3 12 3C15.6 3 18.5 5.9 18.5 9.5C18.5 14.6 13.6 19.4 12 21Z";
const NUMBER = /-?\d*\.?\d+/g;
const ARROW_NUMBERS = (ARROW.match(NUMBER) ?? []).map(Number);
const PIN_NUMBERS = (PIN.match(NUMBER) ?? []).map(Number);
/** The middle of the 24-unit box: the arrow turns about it. */
const CENTER = 12;
/** At rest the arrow points up and to the right, as location arrows do; pointing down is 0. */
const REST_TURN_DEG = -135;
/** As a pin it sits this much lower than the arrow did, as if set down on the map. */
const PIN_DROP = 0.8;
const DECIMALS = 2;

/** The balance: a soft spring chasing an even swing, so the arrow trails it with weight. */
const BALANCE: Spring = { stiffness: 30, damping: 5 };
const SWING_DEG = 26;
const SWING_PERIOD_S = 1.8;
/** The first swing grows in over this long, so rocking never starts with a jolt. */
const SWING_RAMP_S = 0.5;
/** The magnet below: a strong pull, so it swings down, runs a little past, and comes back. */
const MAGNET: Spring = { stiffness: 110, damping: 9 };
/** Home again: a swing back that rocks past rest a little and settles. */
const HOME: Spring = { stiffness: 55, damping: 7.5 };
/** The drop as it becomes a pin, and its rise back: no wobble. */
const CALM: Spring = { stiffness: 170, damping: 24 };
/** The pin's fall on its way back to an arrow. */
const FALL: Spring = { stiffness: 90, damping: 9 };
/** How fast the pin starts to fall, in box units per second. */
const FALL_SPEED = 40;
/** The tail rounding into the pin, or the pin folding back: quick, with a hint of overshoot. */
const MORPH: Spring = { stiffness: 260, damping: 22 };

/** Found: it becomes a pin once it has settled pointing down (within this angle, below this
 * turning speed), so finding the direction reads first; or once this long has passed. */
const SETTLED_DEG = 10;
const SETTLED_SPEED = 140;
const PIN_LATEST_MS = 650;
/** Going home, the arrow turns only once the pin has turned this far back into an arrow. */
const HALF_FOLDED = 0.4;
/** Below these the loop counts as at rest and stops. */
const REST_SPEED = 0.02;
const REST_GAP = 0.004;
/** A frame longer than this (a background tab) counts as this long, so the physics never blows up. */
const SLOWEST_FPS = 30;
const MAX_STEP_S = 1 / SLOWEST_FPS;
const MS_PER_SECOND = 1000;

interface State {
  angle: Motion;
  drop: Motion;
  morph: Motion;
}

function stateAt(angle: number, drop: number, morph: number): State {
  return {
    angle: { value: angle, speed: 0 },
    drop: { value: drop, speed: 0 },
    morph: { value: morph, speed: 0 },
  };
}

export function LocateGlyph({
  prefix,
  phase,
  filled = false,
  foundAfterMs = 0,
}: {
  prefix: string;
  phase: LocatePhase;
  filled?: boolean;
  /**
   * Found, the arrow holds this long before it swings down: so a block can have something else
   * move first and the swing follow from it (a tile's hop, the arrow falling as it comes down).
   * @default 0
   */
  foundAfterMs?: number;
}) {
  const shapeRef = useRef<SVGPathElement>(null);
  // Positions and speeds now. Only the frame loop changes them, writing straight to the path.
  const stateRef = useRef<State>(stateAt(REST_TURN_DEG, 0, 0));
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const shape = shapeRef.current;
    if (!shape) return;
    const state = stateRef.current;
    const show = () => {
      shape.setAttribute("d", outline(state.morph.value));
      shape.setAttribute("transform", placement(state));
    };
    if (reducedMotion) {
      Object.assign(
        state,
        phase === "found" ? stateAt(0, PIN_DROP, 1) : stateAt(REST_TURN_DEG, 0, 0),
      );
      show();
      return;
    }

    // A failed or refused lookup leaves the arrow at rest, as idle does.
    const resting = phase !== "locating" && phase !== "found";
    const startedAt = performance.now();
    const fromPin = state.morph.value > HALF_FOLDED;
    // A pin going home starts to fall.
    if (resting && fromPin) state.drop.speed += FALL_SPEED;
    let last = startedAt;
    let pinning = false;
    let frame = 0;

    const step = (now: number) => {
      // A frame's time can be stamped before the phase changed: never step backwards.
      const dt = Math.min(MAX_STEP_S, Math.max(0, now - last) / MS_PER_SECOND);
      last = now;
      const seconds = (now - startedAt) / MS_PER_SECOND;
      const stillPin = state.morph.value > HALF_FOLDED;
      let heading = REST_TURN_DEG;
      const holding = phase === "found" && now - startedAt < foundAfterMs;
      if (holding) {
        // Not yet: it comes to a stop where it is, until the swing down is due.
        heading = state.angle.value;
      } else if (phase === "found") {
        heading = 0;
        const settled =
          Math.abs(state.angle.value) < SETTLED_DEG &&
          Math.abs(state.angle.speed) < SETTLED_SPEED;
        if (settled || now - startedAt > foundAfterMs + PIN_LATEST_MS) pinning = true;
      } else if (stillPin) {
        // A pin turns back into the arrow where it is before the arrow moves.
        heading = state.angle.value;
      } else if (phase === "locating") {
        heading =
          REST_TURN_DEG +
          SWING_DEG *
            Math.min(1, seconds / SWING_RAMP_S) *
            Math.sin((2 * Math.PI * seconds) / SWING_PERIOD_S);
      }
      const morphTarget = pinning ? 1 : 0;
      const dropTarget = PIN_DROP * morphTarget;
      if (holding) spring(state.angle, heading, BALANCE, dt);
      else if (phase === "found") pendulum(state.angle, heading, MAGNET, dt);
      else spring(state.angle, heading, phase === "locating" ? BALANCE : HOME, dt);
      spring(state.drop, dropTarget, resting && fromPin ? FALL : CALM, dt);
      spring(state.morph, morphTarget, MORPH, dt);
      show();
      const targets: readonly [Motion, number][] = [
        [state.angle, heading],
        [state.drop, dropTarget],
        [state.morph, morphTarget],
      ];
      const still = targets.every(
        ([motion, target]) =>
          Math.abs(motion.speed) < REST_SPEED &&
          Math.abs(motion.value - target) < REST_GAP,
      );
      const done = phase === "found" ? pinning : resting && !stillPin;
      if (!(still && done)) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [phase, reducedMotion, foundAfterMs]);

  return (
    <svg
      className={`${prefix}__icon ${prefix}__locate-glyph`}
      data-phase={phase}
      data-filled={filled ? "" : undefined}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        ref={shapeRef}
        className={`${prefix}__locate-shape`}
        d={ARROW}
        transform={placement(stateAt(REST_TURN_DEG, 0, 0))}
      />
    </svg>
  );
}

/** The arrow at rest and still: the same mark, for a button that only offers to locate. */
export function LocateIcon({ prefix }: { prefix: string }) {
  return (
    <svg className={`${prefix}__icon`} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ARROW} transform={placement(stateAt(REST_TURN_DEG, 0, 0))} />
    </svg>
  );
}

// ── Internals ─────────────────────────────

/** The outline part way from arrow (0) to pin (1); past 1, the overshoot rounds it a touch further. */
function outline(morph: number): string {
  let index = 0;
  return ARROW.replace(NUMBER, () => {
    const from = ARROW_NUMBERS[index] ?? 0;
    const to = PIN_NUMBERS[index] ?? from;
    index += 1;
    return (from + (to - from) * morph).toFixed(DECIMALS);
  });
}

function placement({ angle, drop }: State): string {
  return `translate(0 ${drop.value.toFixed(DECIMALS)}) rotate(${angle.value.toFixed(DECIMALS)} ${String(CENTER)} ${String(CENTER)})`;
}
