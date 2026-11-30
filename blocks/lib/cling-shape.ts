/**
 * clingShape: a round button beside a field, as a drop of the same liquid. How it gives (swelling
 * and flattening under a finger, drawn out as it comes), and the contour of the two run together:
 * the liquid material's own join (lib/liquid-shape), traced as a clip path (lib/liquid-outline),
 * so the neck is never a picture and never late.
 * Docs: https://airflib.com/docs/lib#cling-shape
 */

import { outlineGrid, sheetOutline } from "./liquid-outline";
import type { GlassPane } from "./liquid-shape";

/** Pressed, it is this much wider, and only this much taller: it flattens under the finger. */
const SPREAD = 0.24;
const SWELL = 0.1;
/** Not yet parted from the field, it is this much smaller, so it lies inside it. */
const WAITS_SMALLER = 0.12;
/** Drawn out along its way, by its speed; half as much thinner across, as a drop. */
const DRAWN_PER_SPEED = 0.022;
const DRAWN_MAX = 0.14;
const THINNER = 0.5;
/** How near the two run together, in px: left alone nearer than they ever stand, held much sooner. */
const GRAVITY = 4;
const GRAVITY_HELD = 8;
/** Parting or rejoining, the neck is drawn out this much further before it breaks. */
const GRAVITY_PARTING = 6;
/** Lapping deeper than this, in px, they are one body already and the join may not swell it. */
const ONE_BODY = 26;
/** The outline's samples, in px: the true shapes lie on it, only the neck is seen. */
const STEP = 2;

export interface Give {
  x: number;
  y: number;
  /** How near they run together, in px. */
  gravity: number;
}

/**
 * How the button gives. `press` runs 0–1 under a finger, `here` -1–0 as it comes; either springs
 * past its end. `speed` is how fast it comes.
 */
export function giveAt(press: number, here: number, speed: number): Give {
  const size = 1 + WAITS_SMALLER * here;
  const drawn = Math.min(Math.max(speed * DRAWN_PER_SPEED, -DRAWN_MAX), DRAWN_MAX);
  return {
    x: size + SPREAD * press + drawn,
    y: size + SWELL * press - drawn * THINNER,
    gravity:
      GRAVITY +
      GRAVITY_HELD * Math.max(press, 0) +
      GRAVITY_PARTING * Math.min(Math.max(-here, 0), 1),
  };
}

/**
 * The contour of the field and the button run together, in the sheet's px, or "" while they stand
 * apart. `button` is as it is drawn now, given and all.
 */
export function clingPath(
  field: GlassPane,
  button: GlassPane,
  gravity: number,
  sheet: { width: number; height: number },
): string {
  const gap = Math.max(
    button.x - (field.x + field.width),
    field.x - (button.x + button.width),
  );
  if (gap >= gravity || gap <= -ONE_BODY) return "";
  const merge = gravity * Math.min(1 + gap / ONE_BODY, 1);
  const grid = outlineGrid([field, button], { ...sheet, merge, step: STEP });
  return sheetOutline(grid);
}
