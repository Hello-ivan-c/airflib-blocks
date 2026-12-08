/**
 * locateGlyph: the "where am I" icon, in three phases (`data-phase`).
 * - `idle`: a location arrow, pointing up and to the right.
 * - `locating`: it rocks to and fro like a balance, in long, even swings about its resting direction.
 * - `found`: as if a magnet below pulled it, it swings down, is caught as it first points straight
 *   down, at the person holding the screen (`onArrive`), runs a few degrees past by its own weight
 *   and comes back, and a beat after it arrived its notched tail rounds into a map pin's head.
 * Back to `idle`: the pin drops, turning back into the arrow on the way, and the arrow swings home,
 * rocking a little before it settles.
 * Given the `tile` it stands on, it pushes that back as it moves: the tile turns a little against a
 * sharp swing and is pressed as the pin sets down, through two custom properties the block's CSS reads.
 * The motion keeps its own time, so whatever goes with it (a sound, a haptic tap) is told by
 * `onArrive`, never by a timer of its own: from there the pin sets down on a fixed beat.
 * All of it is physics in one frame loop, written straight to the DOM: a change of phase carries on
 * from the current position and speed, never from a fixed start. `LocateIcon` is the same arrow,
 * still, for a button that only offers to locate. The arrow and the pin are one
 * outline with the same points, so the change is a true morph. Each block styles the parts:
 * `__locate-glyph` (`data-filled` for the solid look) and `__locate-shape`.
 * Docs: https://airflib.com/docs/lib#locate-glyph
 */
"use client";

import { type RefObject, useEffect, useRef } from "react";

import { type Motion, pendulum, type Spring, spring } from "./spring";
import type { LocatePhase } from "./use-locate";
import { useReducedMotion } from "./use-reduced-motion";
import { useStableCallback } from "./use-stable-callback";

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
/** A squash is a small fraction: written finer, or its last steps would show. */
const SQUASH_DECIMALS = 4;

/** The balance: a soft spring chasing an even swing, so the arrow trails it with weight. */
const BALANCE: Spring = { stiffness: 30, damping: 5 };
const SWING_DEG = 26;
const SWING_PERIOD_S = 1.8;
/** The first swing grows in over this long, so rocking never starts with a jolt. */
const SWING_RAMP_S = 0.5;
/** The magnet below, from afar: a steady pull that swings the arrow down with weight. */
const MAGNET: Spring = { stiffness: 90, damping: 10 };
/**
 * The magnet up close: the moment the arrow first points down it has it, a tight hold that lets it
 * run a few degrees past and brings it straight back, in one rock and no more.
 */
const CATCH: Spring = { stiffness: 480, damping: 26 };
/** Pointing down is 0 and the arrow comes to it from below: within this of it, it has arrived. */
const ARRIVED_DEG = 1;
/**
 * The beat of the landing: the needle arrives, rocks once past and back (CATCH takes about this
 * long over it), and only then, pointing straight down, starts to round into the pin. Counted from
 * the arrival, so the pin sets down the same beat after it wherever the swing came from.
 */
const PIN_BEAT_MS = 165;
/**
 * From `found` to a whole pin, at the latest, for whoever holds `found` on show (lib/use-locate, a
 * flow that moves on after it). It is made of the arrival, 0.33–0.63 s after `found` by where the
 * rocking was (MAGNET), then PIN_BEAT_MS, then the rounding, some 0.17 s (MORPH): 0.97 s at
 * most, and a frame or two. Change any of those and this is the number to work out again.
 */
export const PIN_WHOLE_BY_MS = 1000;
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

/**
 * The tile under the glyph is a body of its own on a spring, and the glyph pushes it back: a sharp
 * turn of the arrow turns the tile a little the other way, the pin setting down or springing up
 * presses it. So the tile moves only because the glyph did, at the very same moment, and wobbles
 * out by its own spring. The glyph turns with it, as anything standing on it would.
 */
const TILE_TURN: Spring = { stiffness: 240, damping: 10 };
const TILE_SQUASH: Spring = { stiffness: 380, damping: 12 };
/** Share of the arrow's turning push (deg/s²) that reaches the tile. */
const TILE_TURN_SHARE = 0.11;
/** Share of the pin's up-and-down push (box units/s²) that presses the tile. */
const TILE_SQUASH_SHARE = 0.05;
/** Share of the head's rounding push (per s²): the pin swelling as it sets down presses the tile most. */
const TILE_SETTLE_SHARE = 0.32;
/** A push stronger than this is felt as this (a kick lasting one frame would jolt the tile). */
const MAX_PUSH_TURN = 9000;
const MAX_PUSH_SQUASH = 260;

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
  /** The tile's turn in degrees, and how far it is pressed (0 at rest, 0.1 is a tenth flatter). */
  tileTurn: Motion;
  squash: Motion;
}

function stateAt(angle: number, drop: number, morph: number): State {
  return {
    angle: { value: angle, speed: 0 },
    drop: { value: drop, speed: 0 },
    morph: { value: morph, speed: 0 },
    tileTurn: { value: 0, speed: 0 },
    squash: { value: 0, speed: 0 },
  };
}

export function LocateGlyph({
  prefix,
  phase,
  filled = false,
  tile,
  onArrive,
}: {
  prefix: string;
  phase: LocatePhase;
  filled?: boolean;
  /**
   * The tile the glyph stands on. It is given `--<prefix>-tile-turn` (degrees, a number) and
   * `--<prefix>-tile-squash` (0 at rest, 0.1 a tenth flatter) every frame, for the block's CSS to
   * turn and press it. @default undefined (no tile moves)
   */
  tile?: RefObject<HTMLElement | null>;
  /**
   * Found, the moment the needle first points straight down: once for each `found`, and at once
   * with reduced motion. The pin starts to set down a beat after it (PIN_BEAT_MS) and is whole
   * about a third of a second after it, so this is the place for what should land with the
   * motion. @default undefined
   */
  onArrive?: () => void;
}) {
  const shapeRef = useRef<SVGPathElement>(null);
  // Positions and speeds now. Only the frame loop changes them, writing straight to the path.
  const stateRef = useRef<State>(stateAt(REST_TURN_DEG, 0, 0));
  const reducedMotion = useReducedMotion();
  // Said once for each `found`, however often the loop below starts again within it.
  const arrivedRef = useRef(false);
  const tellArrived = useStableCallback(() => {
    if (arrivedRef.current) return;
    arrivedRef.current = true;
    onArrive?.();
  });

  useEffect(() => {
    const shape = shapeRef.current;
    if (!shape) return;
    const state = stateRef.current;
    const show = () => {
      shape.setAttribute("d", outline(state.morph.value));
      shape.setAttribute("transform", placement(state));
      tile?.current?.style.setProperty(
        `--${prefix}-tile-turn`,
        state.tileTurn.value.toFixed(DECIMALS),
      );
      tile?.current?.style.setProperty(
        `--${prefix}-tile-squash`,
        state.squash.value.toFixed(SQUASH_DECIMALS),
      );
    };
    if (phase !== "found") arrivedRef.current = false;
    if (reducedMotion) {
      Object.assign(
        state,
        phase === "found" ? stateAt(0, PIN_DROP, 1) : stateAt(REST_TURN_DEG, 0, 0),
      );
      show();
      if (phase === "found") tellArrived();
      return;
    }

    // A failed or refused lookup leaves the arrow at rest, as idle does.
    const resting = phase !== "locating" && phase !== "found";
    const startedAt = performance.now();
    const fromPin = state.morph.value > HALF_FOLDED;
    // A pin going home starts to fall.
    if (resting && fromPin) state.drop.speed += FALL_SPEED;
    let last = startedAt;
    // Found: when the needle first pointed down, and whether the pin has started to set down.
    let arrivedAt: number | null = null;
    // Found again while still a pin, it stays one.
    let pinning = phase === "found" && fromPin;
    let frame = 0;

    const step = (now: number) => {
      // A frame's time can be stamped before the phase changed: never step backwards.
      const dt = Math.min(MAX_STEP_S, Math.max(0, now - last) / MS_PER_SECOND);
      last = now;
      const seconds = (now - startedAt) / MS_PER_SECOND;
      const stillPin = state.morph.value > HALF_FOLDED;
      let heading = REST_TURN_DEG;
      if (phase === "found") {
        heading = 0;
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
      // The glyph's speeds before this step: what the step adds to them is its push on the tile.
      const turning = state.angle.speed;
      const sinking = state.drop.speed;
      const rounding = state.morph.speed;
      if (phase !== "found") {
        spring(state.angle, heading, phase === "locating" ? BALANCE : HOME, dt);
      } else if (arrivedAt === null) {
        pendulum(state.angle, heading, MAGNET, dt);
        if (state.angle.value > -ARRIVED_DEG) {
          arrivedAt = now;
          tellArrived();
        }
      } else {
        spring(state.angle, heading, CATCH, dt);
        if (now - arrivedAt >= PIN_BEAT_MS) pinning = true;
      }
      const morphTarget = pinning ? 1 : 0;
      const dropTarget = PIN_DROP * morphTarget;
      spring(state.drop, dropTarget, resting && fromPin ? FALL : CALM, dt);
      spring(state.morph, morphTarget, MORPH, dt);
      if (dt > 0) {
        // The glyph's push on the tile is its own acceleration this frame, turned about: the tile
        // turns against the arrow and gives under a pin coming down. The head rounding out presses
        // the same way it grows.
        const turnPush = clamp((state.angle.speed - turning) / dt, MAX_PUSH_TURN);
        const sinkPush = clamp((state.drop.speed - sinking) / dt, MAX_PUSH_SQUASH);
        const roundPush = clamp((state.morph.speed - rounding) / dt, MAX_PUSH_SQUASH);
        state.tileTurn.speed -= TILE_TURN_SHARE * turnPush * dt;
        state.squash.speed +=
          (TILE_SETTLE_SHARE * roundPush - TILE_SQUASH_SHARE * sinkPush) * dt;
      }
      spring(state.tileTurn, 0, TILE_TURN, dt);
      spring(state.squash, 0, TILE_SQUASH, dt);
      show();
      const targets: readonly [Motion, number][] = [
        [state.angle, heading],
        [state.drop, dropTarget],
        [state.morph, morphTarget],
        [state.tileTurn, 0],
        [state.squash, 0],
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
  }, [phase, reducedMotion, prefix, tile, tellArrived]);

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

/** Where the glyph stands: its own turn and drop, turned with the tile under it. */
function placement({ angle, drop, tileTurn }: State): string {
  const turn = angle.value + tileTurn.value;
  return `translate(0 ${drop.value.toFixed(DECIMALS)}) rotate(${turn.toFixed(DECIMALS)} ${String(CENTER)} ${String(CENTER)})`;
}

/** `value` held within `limit` either side of zero. */
function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}
