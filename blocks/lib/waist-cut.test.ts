import { describe, expect, it } from "vitest";

import { waistCut } from "./waist-cut";

/** Radii in the generated path: `A<r> <r>` pairs, in order (shoulder, tip, shoulder). */
function arcRadii(clipPath: string): number[] {
  return [...clipPath.matchAll(/A([\d.]+) [\d.]+/g)].map((match) => Number(match[1]));
}

describe("waistCut", () => {
  it("keeps the shoulder radius while it closes, and rounds the tip out", () => {
    const [shoulderOpen, tipOpen] = arcRadii(waistCut(20, 113, 1).clipPath);
    const [shoulderHalf, tipHalf] = arcRadii(waistCut(20, 113, 0.5).clipPath);

    expect(shoulderHalf).toBe(shoulderOpen);
    expect(tipHalf).toBeGreaterThan(tipOpen ?? 0);
  });

  it("never thins: height shrinks slower than a uniform scale would", () => {
    const open = waistCut(20, 113, 1);
    const half = waistCut(20, 113, 0.5);

    expect(half.depthPx).toBeLessThan(open.depthPx);
    expect(half.heightPx).toBeGreaterThan(open.heightPx * (half.depthPx / open.depthPx));
  });

  it("keeps the perfect waist's points: 24 deep and 48 tall, tip round its middle", () => {
    const open = waistCut(20, 113);

    expect([open.depthPx, open.heightPx]).toEqual([24, 48]);
    expect(open.clipPath).toContain(
      "M4 -24H0A20 20 0 0 1 -20 -4A4 4 0 0 0 -20 4A20 20 0 0 1 0 24H4Z",
    );
  });

  it("is never a picture, at any depth: a picture blinks until it is decoded", () => {
    for (let step = 0; step <= 100; step += 1) {
      expect(waistCut(24, 113, step / 100).clipPath).toMatch(
        /^path\(evenodd, "[^:]+"\)$/,
      );
    }
  });

  it("never leaves a point: a half that has no room is a pill, at any height and radius", () => {
    for (let height = 40; height <= 200; height += 4) {
      for (let radius = 0; radius <= 64; radius += 4) {
        for (let step = 0; step <= 20; step += 1) {
          const cut = waistCut(radius, height, step / 20);
          const room = height / 2 - cut.rightRadiusPx - cut.heightPx / 2;
          expect(room).toBeGreaterThanOrEqual(-1e-9);
        }
      }
    }
    const pill = waistCut(32, 113);
    const [shoulder] = arcRadii(pill.clipPath);
    expect(shoulder).toBeCloseTo(pill.rightRadiusPx, 2);
    expect(pill.rightRadiusPx + pill.heightPx / 2).toBeCloseTo(113 / 2, 6);
  });

  it("disappears when closed: the plate is whole", () => {
    expect(arcRadii(waistCut(20, 113, 0).clipPath)).toEqual([]);
  });
});
