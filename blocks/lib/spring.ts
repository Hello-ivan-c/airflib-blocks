/**
 * spring: one step of physical motion for frame loops. `spring` pulls a value towards a target in
 * proportion to the distance (a damped spring); `pendulum` pulls an angle in degrees in proportion
 * to the sine of it, as gravity swings a pendulum or a magnet a compass needle, so wide swings come
 * back more slowly than small ones. Both brake in proportion to speed.
 * Docs: https://airflib.com/docs/lib#spring
 */

/** A value in motion: where it is, and how fast it moves (units per second). */
export interface Motion {
  value: number;
  speed: number;
}

/** How hard it pulls towards its target, and how much it brakes. */
export interface Spring {
  stiffness: number;
  damping: number;
}

const DEGREES_PER_HALF_TURN = 180;
const RADIANS_PER_DEGREE = Math.PI / DEGREES_PER_HALF_TURN;

/** One step of a damped spring (semi-implicit Euler: stable at frame-sized steps). */
export function spring(
  motion: Motion,
  target: number,
  { stiffness, damping }: Spring,
  dt: number,
): void {
  step(motion, -stiffness * (motion.value - target) - damping * motion.speed, dt);
}

/** One step of a damped pendulum swinging about `target` (all in degrees). */
export function pendulum(
  motion: Motion,
  target: number,
  { stiffness, damping }: Spring,
  dt: number,
): void {
  const pull =
    Math.sin((motion.value - target) * RADIANS_PER_DEGREE) / RADIANS_PER_DEGREE;
  step(motion, -stiffness * pull - damping * motion.speed, dt);
}

function step(motion: Motion, acceleration: number, dt: number): void {
  motion.speed += acceleration * dt;
  motion.value += motion.speed * dt;
}
