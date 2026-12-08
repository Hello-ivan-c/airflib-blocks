import { describe, expect, it } from "vitest";

import { atlasLayout, paneImage, setPaneImage } from "./liquid-images";

describe("atlasLayout", () => {
  it("gives one picture a full cell", () => {
    expect(atlasLayout(1)).toEqual({ columns: 1, rows: 1, cell: 1024 });
  });

  it("lays pictures out near a square, never past the largest texture", () => {
    expect(atlasLayout(2)).toEqual({ columns: 2, rows: 1, cell: 1024 });
    expect(atlasLayout(5)).toEqual({ columns: 3, rows: 2, cell: 682 });
    const { columns, rows, cell } = atlasLayout(8);
    expect(columns * cell).toBeLessThanOrEqual(2048);
    expect(rows * cell).toBeLessThanOrEqual(2048);
    expect(columns * rows).toBeGreaterThanOrEqual(8);
  });
});

describe("setPaneImage", () => {
  it("names a pane's picture until it is taken away", () => {
    const pane = document.createElement("div");
    const clear = setPaneImage(pane, "/a.jpg");
    expect(paneImage(pane)).toBe("/a.jpg");
    clear();
    expect(paneImage(pane)).toBeUndefined();
  });

  it("keeps a newer picture when an older one is taken away", () => {
    const pane = document.createElement("div");
    const clearOld = setPaneImage(pane, "/a.jpg");
    setPaneImage(pane, "/b.jpg");
    clearOld();
    expect(paneImage(pane)).toBe("/b.jpg");
  });
});
