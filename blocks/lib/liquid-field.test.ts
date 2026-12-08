import { describe, expect, it } from "vitest";

import { bevel, glassMaps } from "./liquid-field";
import { type GlassPane, paneDistance, sheetDistance } from "./liquid-shape";

const RGBA = 4;
const square = (x: number): GlassPane => ({ x, y: 0, width: 20, height: 20, radius: 4 });
/** A sheet pixel's first byte in a map that holds only the area round its panes; NaN outside it. */
const at = (maps: ReturnType<typeof glassMaps>, col: number, row: number) => {
  const c = col - maps.left;
  const r = row - maps.top;
  const inside = c >= 0 && r >= 0 && c < maps.width && r < maps.height;
  return inside ? (r * maps.width + c) * RGBA : Number.NaN;
};

describe("liquid field", () => {
  it("measures a rounded rectangle: negative inside, zero on the edge, positive outside", () => {
    const pane = square(0);
    expect(paneDistance(10, 10, pane)).toBeLessThan(0);
    expect(paneDistance(20, 10, pane)).toBeCloseTo(0);
    expect(paneDistance(30, 10, pane)).toBeCloseTo(10);
  });

  it("grows a neck between panes closer than the merge distance", () => {
    // 10 px apart, merge 20: the point midway is inside the joined glass.
    expect(sheetDistance(25, 10, [square(0), square(30)], 20)).toBeLessThan(0);
  });

  it("keeps panes further apart than the merge distance separate", () => {
    expect(sheetDistance(25, 10, [square(0), square(30)], 4)).toBeGreaterThan(0);
  });

  it("bends most at the edge and not at all past the bevel", () => {
    expect(bevel(0, 10)).toBe(1);
    expect(bevel(5, 10)).toBeGreaterThan(0);
    expect(bevel(5, 10)).toBeLessThan(0.5);
    expect(bevel(12, 10)).toBe(0);
  });

  it("draws a lens that bends outward at its edge, with the glass's shape in its alpha", () => {
    const maps = glassMaps([{ x: 0, y: 0, width: 40, height: 20, radius: 10 }], {
      width: 60,
      height: 20,
      scale: 1,
      merge: 0,
      depth: 8,
    });
    const pixel = (col: number, row: number) => at(maps, col, row);

    expect(maps.lens[pixel(20, 10) + 3]).toBe(255);
    expect(maps.lens[pixel(55, 10) + 3] ?? 0).toBe(0);
    // Only the area round the pane is drawn: the empty sheet past it is no part of the map.
    expect(maps.width).toBeLessThan(60);
    // Near the right edge the lens looks further right: red above the middle.
    expect(maps.lens[pixel(38, 10)]).toBeGreaterThan(128);
    // In the middle it looks straight through.
    expect(maps.lens[pixel(20, 10)]).toBe(128);
  });

  it("leaves no seam where panes meet: the crest of a neck does not bend", () => {
    // A small pane half under a wide one: their join runs between them.
    const panes: GlassPane[] = [
      { x: 0, y: 0, width: 80, height: 20, radius: 10 },
      { x: 30, y: 12, width: 20, height: 20, radius: 10 },
    ];
    const maps = glassMaps(panes, {
      width: 80,
      height: 40,
      scale: 1,
      merge: 10,
      depth: 12,
    });
    const red = (col: number, row: number) => maps.lens[at(maps, col, row)] ?? 128;

    // Across the middle column, the sideways bend never jumps from one side to the other.
    for (let row = 1; row < 30; row++) {
      expect(Math.abs(red(40, row) - red(40, row - 1))).toBeLessThan(40);
    }
  });

  it("flattens only the pressed pane's glass", () => {
    const drop: GlassPane = { x: 0, y: 0, width: 30, height: 30, radius: 15 };
    const bar: GlassPane = { x: 60, y: 0, width: 60, height: 30, radius: 15 };
    const options = { width: 130, height: 30, scale: 1, merge: 0, depth: 15 };
    const calm = glassMaps([drop, bar], options);
    const held = glassMaps([{ ...drop, press: 1 }, bar], options);
    const red = (maps: typeof calm, col: number) => maps.lens[at(maps, col, 15)];

    // Inside the drop the bend changes; inside the bar not at all.
    expect(red(held, 8)).not.toBe(red(calm, 8));
    expect(red(held, 70)).toBe(red(calm, 70));
  });
});
