import { describe, expect, it } from "vitest";

import { cellsFor, coverPlacement, mosaicLayout, tileColours } from "./mosaic-picture";

describe("coverPlacement", () => {
  it("fills a wider box edge to edge and crops a tall picture top and bottom, centred", () => {
    expect(
      coverPlacement({ width: 500, height: 1000 }, { width: 400, height: 300 }),
    ).toEqual({ x: 0, y: -250, width: 400, height: 800 });
  });

  it("crops a wide picture left and right, centred", () => {
    expect(
      coverPlacement({ width: 2000, height: 1000 }, { width: 300, height: 300 }),
    ).toEqual({ x: -150, y: 0, width: 600, height: 300 });
  });
});

describe("cellsFor", () => {
  it("counts a cell part-in as a whole one, and never fewer than one", () => {
    expect(cellsFor({ width: 720, height: 880 }, 32)).toEqual({ width: 23, height: 28 });
    expect(cellsFor({ width: 0, height: 5 }, 32)).toEqual({ width: 1, height: 1 });
  });
});

describe("mosaicLayout", () => {
  it("lays the dots finest, each next level twice as large, up to about one coarse tile across", () => {
    const layout = mosaicLayout({ width: 720, height: 880 }, 12);

    expect(layout.levels.map((level) => level.tile)).toEqual([
      12, 24, 48, 96, 192, 384, 768,
    ]);
    expect(layout.levels[0]).toEqual({ tile: 12, columns: 60, rows: 74, row: 0 });
    expect(layout.levels[6]).toEqual({
      tile: 768,
      columns: 2,
      rows: 2,
      row: 74 + 38 + 20 + 10 + 6 + 4,
    });
    expect(layout.atlas).toEqual({ width: 60, height: 74 + 38 + 20 + 10 + 6 + 4 + 2 });
  });
});

describe("tileColours", () => {
  it("averages the samples whose centres lie in each tile, and clamps tiles past the box", () => {
    // A 4×2 box of 1 px samples: the left half black, the right half white.
    const box = { width: 4, height: 2 };
    const samples = new Uint8ClampedArray(
      [0, 0, 255, 255, 0, 0, 255, 255].flatMap((value) => [value, value, value, 255]),
    );
    const layout = mosaicLayout(box, 2);
    const colours = tileColours(samples, box, 1, box, layout);

    expect(layout.levels).toEqual([{ tile: 2, columns: 2, rows: 2, row: 0 }]);
    // The first row reaches above the box and averages the part inside it: black, then white.
    expect([...colours.slice(0, 4)]).toEqual([0, 0, 0, 255]);
    expect([...colours.slice(4, 8)]).toEqual([255, 255, 255, 255]);
  });
});
