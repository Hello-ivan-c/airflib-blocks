/**
 * createWobble: the give of the glass. A pane goes exactly where it is put, never late; its glass
 * stretches along the way it moves, at any angle, thinner across, the faster the more. When it
 * stops, the stretch springs back past its shape, squashing it across for a moment, and settles, as
 * a drop of water does; pressed, the glass spreads evenly on every side and flattens (its `press`; only
 * that pane's glass, lib/liquid-field), as a drop under a fingertip. Elasticity sets all three:
 * how far it stretches, how loosely it settles, how much it swells. Each pane keeps its own motion.
 * Docs: https://airflib.com/docs/lib#liquid-motion
 */
import type { GlassPane } from "./liquid-shape";

/** Stretch per px/ms of speed, at full elasticity. */
const STRETCH_PER_SPEED = 0.3;
/** The most a pane stretches, as a share of its size. */
const MAX_STRETCH = 0.45;
/** The spring the stretch rides on: quick, and under-damped so it overshoots into a squash once. */
const STIFFNESS = 0.0011;
const DAMPING = 0.028;
/** Below this the stretch has settled: nothing left to draw. */
const REST = 0.001;
/** Speeds below this (px/ms) keep the last direction: a pane slowing down does not swing round. */
const TURN_SPEED = 0.05;
/** How much a pressed pane swells, as a share of its size, at full elasticity. */
const SWELL = 0.16;
/** The swell's spring: a soft give under the finger, a little bounce on release. */
const SWELL_STIFFNESS = 0.0007;
const SWELL_DAMPING = 0.03;
/** More elastic glass settles more loosely: its damping falls from this share to that. */
const FIRM_DAMPING = 1.25;
const LOOSE_DAMPING = 0.7;
/** Longest step simulated at once, in ms: a stalled frame never flings the drop. */
const MAX_STEP_MS = 32;
/** How much of each frame's speed reaches the smoothed speed: pointer events arrive unevenly. */
const SPEED_SMOOTHING = 0.5;

interface PaneMotion {
  x: number;
  y: number;
  /** Smoothed velocity, px/ms. */
  velocityX: number;
  velocityY: number;
  /** Unit direction of the stretch. */
  dirX: number;
  dirY: number;
  amount: number;
  rate: number;
  swell: number;
  swellRate: number;
}

export interface Wobble {
  /**
   * The panes as their glass is drawn now: where they are, stretched by how they move. `moving` is
   * true while any stretch has not settled, so the glass must be drawn again next frame.
   */
  step: (
    panes: readonly GlassPane[],
    elements: readonly HTMLElement[],
    time: number,
    elasticity: number,
    pressed: ReadonlySet<HTMLElement>,
  ) => { panes: GlassPane[]; moving: boolean };
}

export function createWobble(): Wobble {
  const motions = new WeakMap<HTMLElement, PaneMotion>();
  let last = 0;

  return {
    step(panes, elements, time, elasticity, pressed) {
      const elapsed = last === 0 ? 0 : Math.min(time - last, MAX_STEP_MS);
      last = time;
      let moving = false;
      const drawn = panes.map((pane, index) => {
        const element = elements[index];
        const x = pane.x + pane.width / 2;
        const y = pane.y + pane.height / 2;
        if (!element || elasticity <= 0) return pane;
        const motion = motions.get(element) ?? fresh(x, y);
        motions.set(element, motion);
        if (elapsed > 0) {
          advance(motion, x, y, elapsed, elasticity);
          const want = pressed.has(element) ? SWELL * elasticity : 0;
          motion.swellRate +=
            (SWELL_STIFFNESS * (want - motion.swell) - SWELL_DAMPING * motion.swellRate) *
            elapsed;
          motion.swell += motion.swellRate * elapsed;
        }
        motion.x = x;
        motion.y = y;
        const still = [motion.amount, motion.rate, motion.swell, motion.swellRate].every(
          (value) => Math.abs(value) < REST,
        );
        if (still) return pane;
        moving = true;
        const width = pane.width * (1 + motion.swell);
        const height = pane.height * (1 + motion.swell);
        return {
          ...pane,
          x: x - width / 2,
          y: y - height / 2,
          width,
          height,
          radius: pane.radius * (1 + motion.swell),
          press: Math.min(Math.max(motion.swell / (SWELL * elasticity), 0), 1),
          stretch: { x: motion.dirX, y: motion.dirY, amount: motion.amount },
        };
      });
      return { panes: drawn, moving };
    },
  };
}

/** Which panes are held down right now: a finger on one, or a mouse button pressed over it. */
export function trackPresses(
  sheet: HTMLElement,
  panesOf: () => readonly HTMLElement[],
): { pressed: ReadonlySet<HTMLElement>; stop: () => void } {
  const pressed = new Set<HTMLElement>();
  const press = (event: PointerEvent) => {
    const target = event.target instanceof Node ? event.target : null;
    const pane = panesOf().find((each) => target !== null && each.contains(target));
    if (pane) pressed.add(pane);
  };
  const lift = () => {
    pressed.clear();
  };
  sheet.addEventListener("pointerdown", press, { passive: true });
  window.addEventListener("pointerup", lift, { passive: true });
  window.addEventListener("pointercancel", lift, { passive: true });
  return {
    pressed,
    stop: () => {
      sheet.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
    },
  };
}

function fresh(x: number, y: number): PaneMotion {
  return {
    x,
    y,
    velocityX: 0,
    velocityY: 0,
    dirX: 1,
    dirY: 0,
    amount: 0,
    rate: 0,
    swell: 0,
    swellRate: 0,
  };
}

function advance(
  motion: PaneMotion,
  x: number,
  y: number,
  elapsed: number,
  elasticity: number,
): void {
  motion.velocityX += ((x - motion.x) / elapsed - motion.velocityX) * SPEED_SMOOTHING;
  motion.velocityY += ((y - motion.y) / elapsed - motion.velocityY) * SPEED_SMOOTHING;
  const speed = Math.sqrt(motion.velocityX ** 2 + motion.velocityY ** 2);
  if (speed > TURN_SPEED) {
    motion.dirX = motion.velocityX / speed;
    motion.dirY = motion.velocityY / speed;
  }
  const want = Math.min(speed * STRETCH_PER_SPEED * elasticity, MAX_STRETCH);
  const damping = DAMPING * (FIRM_DAMPING - LOOSE_DAMPING * elasticity);
  motion.rate += (STIFFNESS * (want - motion.amount) - damping * motion.rate) * elapsed;
  motion.amount += motion.rate * elapsed;
}
