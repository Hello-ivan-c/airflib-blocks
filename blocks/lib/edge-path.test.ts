import { describe, expect, it } from "vitest";

import { edgePath } from "./edge-path";

describe("edgePath", () => {
  it("runs clockwise from the top middle of a pill", () => {
    expect(edgePath({ width: 100, height: 40, radius: 20 })).toBe(
      "M50 0H80A20 20 0 0 1 100 20V20A20 20 0 0 1 80 40H20A20 20 0 0 1 0 20V20A20 20 0 0 1 20 0Z",
    );
  });

  it("pulls in by the inset, its corner with it", () => {
    expect(edgePath({ width: 100, height: 40, radius: 20, inset: 1 })).toBe(
      "M50 1H80A19 19 0 0 1 99 20V20A19 19 0 0 1 80 39H20A19 19 0 0 1 1 20V20A19 19 0 0 1 20 1Z",
    );
  });

  it("never rounds past a pill, and squares a box with no corner", () => {
    expect(edgePath({ width: 100, height: 40, radius: 99 })).toBe(
      edgePath({ width: 100, height: 40, radius: 20 }),
    );
    expect(edgePath({ width: 10, height: 10, radius: 0 })).toBe(
      "M5 0H10A0 0 0 0 1 10 0V10A0 0 0 0 1 10 10H0A0 0 0 0 1 0 10V0A0 0 0 0 1 0 0Z",
    );
  });
});
