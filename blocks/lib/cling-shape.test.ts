import { describe, expect, it } from "vitest";

import { clingPath, giveAt } from "./cling-shape";

const FIELD = { x: 16, y: 16, width: 240, height: 57, radius: 20 };
const SHEET = { width: 332, height: 89 };

/** A 52px button 8px from the field, given as it gives. */
function joined(press: number, here: number, speed = 0): string {
  const give = giveAt(press, here, speed);
  const [width, height] = [52 * give.x, 52 * give.y];
  const button = { x: 290 - width / 2, y: 44.5 - height / 2, width, height, radius: 99 };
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

  it("is drawn out along its way as it comes", () => {
    const moving = giveAt(0, 0, 5);

    expect(moving.x).toBeGreaterThan(1);
    expect(moving.y).toBeLessThan(1);
  });
});
