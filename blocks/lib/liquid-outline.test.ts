import { describe, expect, it } from "vitest";

import { outlineGrid, sheetOutline } from "./liquid-outline";
import type { GlassPane } from "./liquid-shape";

const square = (x: number): GlassPane => ({ x, y: 10, width: 30, height: 30, radius: 8 });
const pieces = (path: string) => path.split("M").length - 1;
const outline = (panes: GlassPane[], merge: number) =>
  sheetOutline(outlineGrid(panes, { width: 110, height: 50, merge, step: 2 }));

describe("sheetOutline", () => {
  it("traces one closed loop per piece of glass", () => {
    const apart = outline([square(10), square(70)], 4);

    expect(pieces(apart)).toBe(2);
    expect(apart.endsWith("Z")).toBe(true);
  });

  it("traces panes joined by a neck as one loop", () => {
    expect(pieces(outline([square(10), square(50)], 20))).toBe(1);
  });

  it("draws nothing without panes", () => {
    expect(outline([], 0)).toBe("");
  });
});
