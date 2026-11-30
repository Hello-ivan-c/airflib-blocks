/**
 * diceGlyph: the die of an inspire row. Each new `rolls` tips it over onto its next side, like a
 * stone block given a push: it rises onto its edge, slowing as it climbs, tips past the balance
 * point, falls onto the next side gathering speed, and lands as stone does: it rocks on a little,
 * onto the edge ahead, then back, each time less, and settles.
 * It tips in place (its centre lifts and drops as a rolling block's does, but never travels), so it
 * stays in its tile. Physics in a frame loop, written straight to the DOM; a push while it is
 * still rolling lets the roll run on. It always shows four: a quarter turn leaves the four as it
 * was, so the roll reads as motion, never as a different number. Each block styles it as its `__icon`.
 * Docs: https://airflib.com/docs/lib#dice-glyph
 */
"use client";

import { useEffect, useRef } from "react";

import type { Motion } from "./spring";
import { useReducedMotion } from "./use-reduced-motion";

/** The four pips, in the 24-unit box: small circles in the block's stroke, so they read as dots. */
const NEAR = 9;
const FAR = 15;
const PIP_RADIUS = 1;
type Pip = readonly [number, number];
const FOUR: readonly Pip[] = [
  [NEAR, NEAR],
  [FAR, NEAR],
  [NEAR, FAR],
  [FAR, FAR],
];

/** The face: a 16-unit square resting on the box's floor line, its centre in the middle. */
const CENTER = 12;
const FLOOR = 20;
const HALF_SIDE = 8;
const HALF_DIAGONAL = HALF_SIDE * Math.SQRT2;
const QUARTER_TURN = 90;
const FULL_TURN = 360;
const RADIANS_PER_DEGREE = Math.PI / (FULL_TURN / 2);

/**
 * The tilt is how far it leans off the face it rests on, about the edge it leans on: forward
 * (positive) on its leading edge, back (negative) on its trailing one. Leaning, gravity pulls it back
 * onto the face, harder the less it leans, until at TIP_DEG (its centre over the edge) it falls on
 * over onto the next face. No friction while it leans.
 */
const TIP_DEG = 45;
const GRAVITY = 70;
/**
 * The push: this much more energy than it takes to reach the balance point, so it slows almost to
 * a stop on its edge and then drops; the roll itself takes about 400ms.
 */
const PUSH_MARGIN = 1.2;
const PUSH_SPEED =
  Math.sqrt(PUSH_MARGIN * 2 * GRAVITY * (1 - Math.cos(TIP_DEG * RADIANS_PER_DEGREE))) /
  RADIANS_PER_DEGREE;
/**
 * A block of stone landing flat does not bounce back the way it came: it keeps turning, a little,
 * onto the edge in front, falls back, rocks onto the edge behind, and so on, each time keeping this
 * share of its turning speed. Below the slowest it stays down.
 */
const KNOCK = 0.55;
const SLOWEST_KNOCK = 15;
/** The physics' own step, small enough that a roll plays the same at any frame rate. */
const PHYSICS_FPS = 240;
const PHYSICS_STEP_S = 1 / PHYSICS_FPS;
/** A frame longer than this (a background tab) counts as this long, so the physics never blows up. */
const SLOWEST_FPS = 30;
const MAX_STEP_S = 1 / SLOWEST_FPS;
const MS_PER_SECOND = 1000;
const DECIMALS = 2;

export function DiceGlyph({ prefix, rolls }: { prefix: string; rolls: number }) {
  const bodyRef = useRef<SVGGElement>(null);
  // The tilt now, and the quarter turns already made, so it carries on from where it landed.
  const tiltRef = useRef<Motion>({ value: 0, speed: 0 });
  const turnsRef = useRef(0);
  const seenRef = useRef(rolls);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (rolls === seenRef.current) return;
    seenRef.current = rolls;
    // Reduced, it stays still: the four looks the same after a roll anyway.
    if (reducedMotion) return;
    const body = bodyRef.current;
    if (!body) return;
    const tilt = tiltRef.current;
    // Pushed while at rest, or while still rocking from the last roll: it goes over again.
    if (Math.abs(tilt.speed) < PUSH_SPEED / 2) tilt.speed = PUSH_SPEED;
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      // A frame's time can be stamped before the push began: never step backwards.
      let left = Math.min(MAX_STEP_S, Math.max(0, now - last) / MS_PER_SECOND);
      last = now;
      let resting = false;
      // In small fixed steps, whatever the frame rate: one big step a frame (a busy page at 30 fps)
      // would fall short of the edge and rock for ever instead of settling.
      while (left > 0 && !resting) {
        const dt = Math.min(PHYSICS_STEP_S, left);
        left -= dt;
        resting = stepTilt(tilt, turnsRef, dt);
      }
      body.setAttribute("transform", placement(tilt.value, turnsRef.current));
      if (!resting) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [rolls, reducedMotion]);

  return (
    // Visible overflow: on its edge, the die rises past the box.
    <svg
      className={`${prefix}__icon`}
      data-icon="dice"
      viewBox="0 0 24 24"
      overflow="visible"
      aria-hidden="true"
    >
      <g ref={bodyRef} transform={placement(0, 0)}>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        {FOUR.map(([x, y]) => (
          <circle key={`${String(x)}:${String(y)}`} cx={x} cy={y} r={PIP_RADIUS} />
        ))}
      </g>
    </svg>
  );
}

// ── Internals ─────────────────────────────

/** One step of the die leaning, tipping over and knocking down. True once it rests flat. */
function stepTilt(tilt: Motion, turns: { current: number }, dt: number): boolean {
  let before = tilt.value;
  const pull =
    (GRAVITY * Math.sin((TIP_DEG - Math.abs(tilt.value)) * RADIANS_PER_DEGREE)) /
    RADIANS_PER_DEGREE;
  tilt.speed -= Math.sign(tilt.value) * pull * dt;
  tilt.value += tilt.speed * dt;
  // Past its edge, it falls on over: the next face is the one it leans off now.
  const over = tilt.value >= TIP_DEG ? 1 : tilt.value <= -TIP_DEG ? -1 : 0;
  if (over !== 0) {
    turns.current += over;
    tilt.value -= over * QUARTER_TURN;
    before -= over * QUARTER_TURN;
  }
  // Flat on the face again: the knock.
  if (before === 0 || Math.sign(before) === Math.sign(tilt.value)) return false;
  tilt.value = 0;
  tilt.speed = Math.abs(tilt.speed * KNOCK) < SLOWEST_KNOCK ? 0 : tilt.speed * KNOCK;
  return tilt.speed === 0;
}

/** Turned about its middle and lifted as a block leaning on its edge is, without moving along. */
function placement(tilt: number, turns: number): string {
  // Up is negative: flat, the centre is HALF_SIDE above the floor; on its edge, HALF_DIAGONAL.
  // (`|| 0` turns a rounded -0 into 0.)
  const shift =
    FLOOR -
    CENTER -
    HALF_DIAGONAL * Math.cos((TIP_DEG - Math.abs(tilt)) * RADIANS_PER_DEGREE);
  const turn = (turns * QUARTER_TURN + tilt) % FULL_TURN;
  return `translate(0 ${String(Number(shift.toFixed(DECIMALS)) || 0)}) rotate(${turn.toFixed(DECIMALS)} ${String(CENTER)} ${String(CENTER)})`;
}
