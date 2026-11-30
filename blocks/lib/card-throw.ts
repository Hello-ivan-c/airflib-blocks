/**
 * cardThrow: where a thrown card ends up. It carries the release speed for a
 * moment, with a minimum so a gentle flick still clears the deck, and flies
 * straight right when there is no motion to follow (keyboard).
 * Docs: https://airflib.com/docs/lib#card-throw
 */

/** How long a thrown card flies out. */
export const THROW_MS = 220;
/** Throw distance is the release speed (px/ms) carried for this long. */
const CARRY_MS = 300;
const MIN_DISTANCE_PX = 260;
const MAX_DISTANCE_PX = 900;
/** Below this speed (px/ms) the card follows its offset, not the pointer. */
const VELOCITY_IDLE = 0.05;
/** A card offset smaller than this (px) counts as untouched. */
const OFFSET_IDLE_PX = 1;

export interface Point {
  x: number;
  y: number;
}

/** The distance to add to the card's current position. */
export function throwVector(velocity: Point, offset: Point): Point {
  const speed = Math.hypot(velocity.x, velocity.y);
  const travel = Math.hypot(offset.x, offset.y);
  const direction =
    speed > VELOCITY_IDLE
      ? { x: velocity.x / speed, y: velocity.y / speed }
      : travel > OFFSET_IDLE_PX
        ? { x: offset.x / travel, y: offset.y / travel }
        : { x: 1, y: 0 };
  const distance = Math.min(MAX_DISTANCE_PX, Math.max(MIN_DISTANCE_PX, speed * CARRY_MS));
  return { x: direction.x * distance, y: direction.y * distance };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
