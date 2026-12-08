/**
 * mosaicTravel: the ways a mosaic (lib/mosaic-shader) can travel across a picture, along a side or
 * a diagonal, each as a unit vector with y down.
 * Docs: https://airflib.com/docs/lib#mosaic-travel
 */

export type MosaicDirection =
  "down-right" | "down" | "down-left" | "left" | "up-left" | "up" | "up-right" | "right";

const DIAGONAL = Math.SQRT1_2;

const TRAVEL: Record<MosaicDirection, readonly [x: number, y: number]> = {
  "down-right": [DIAGONAL, DIAGONAL],
  down: [0, 1],
  "down-left": [-DIAGONAL, DIAGONAL],
  left: [-1, 0],
  "up-left": [-DIAGONAL, -DIAGONAL],
  up: [0, -1],
  "up-right": [DIAGONAL, -DIAGONAL],
  right: [1, 0],
};

/** A direction as the unit vector the mosaic travels along. */
export function travelOf(direction: MosaicDirection): readonly [x: number, y: number] {
  return TRAVEL[direction];
}
