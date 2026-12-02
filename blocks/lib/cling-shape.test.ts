import { describe, expect, it } from "vitest";

import { clingPath, giveAt, givenPane } from "./cling-shape";
import { paneDistance } from "./liquid-shape";

const FIELD = { x: 16, y: 16, width: 240, height: 57, radius: 20 };
const SHEET = { width: 332, height: 89 };

/** A 52px button 8px from the field, given as it gives. */
function joined(press: number, here: number, speed = 0): string {
  const give = giveAt(press, here, speed);
  const button = givenPane({ x: 264, y: 18.5, width: 52, height: 52, radius: 26 }, give);
  return clingPath(FIELD, button, give.gravity, SHEET);
}

describe("clingShape", () => {
  it("stands apart left alone, and springing past its size as it comes", () => {
    expect(joined(0, 0)).toBe("");
    expect(joined(0, 0.12)).toBe("");
  });

  it("flattens under a finger and runs into the field: one contour", () => {
    const give = giveAt(1, 0, 0);

    expect(give.x).toBeGreaterThan(give.y);
    expect(give.y).toBeGreaterThan(1);
    expect(joined(1, 0).match(/M/g)).toHaveLength(1);
  });

  it("parts as one drop does: a neck while lapping or barely apart, none inside the field", () => {
    const at = (x: number) =>
      clingPath(
        FIELD,
        { x, y: 18.5, width: 48, height: 48, radius: 24 },
        giveAt(0, -0.8, 0).gravity,
        SHEET,
      );

    expect(at(204)).toBe("");
    expect(at(244).match(/M/g)).toHaveLength(1);
    expect(at(261).match(/M/g)).toHaveLength(1);
  });

  it("draws a round button given unevenly as an ellipse of its sides, not a pill", () => {
    const give = { x: 0.9, y: 1.1, gravity: 4 };
    const pane = givenPane({ x: 0, y: 0, width: 48, height: 48, radius: 24 }, give);
    const [halfW, halfH] = [(48 * give.x) / 2, (48 * give.y) / 2];

    // On the contour at the ends of both axes and on the diagonal of the ellipse between them; a
    // pill of the same sides would hold the diagonal point well inside.
    expect(paneDistance(24 + halfW, 24, pane)).toBeCloseTo(0, 5);
    expect(paneDistance(24, 24 + halfH, pane)).toBeCloseTo(0, 5);
    expect(
      Math.abs(paneDistance(24 + halfW * Math.SQRT1_2, 24 + halfH * Math.SQRT1_2, pane)),
    ).toBeLessThan(0.01);
  });

  it("is drawn out along its way as it comes", () => {
    const moving = giveAt(0, 0, 5);

    expect(moving.x).toBeGreaterThan(1);
    expect(moving.y).toBeLessThan(1);
  });
});
