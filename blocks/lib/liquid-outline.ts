/**
 * sheetOutline, sheetClip: the outline of a sheet of glass, as SVG path data and as a `clip-path`.
 * It samples the joined field of the panes (lib/liquid-shape) on a coarse grid and traces where it
 * crosses zero, necks included, with marching squares. Each crossing is placed between samples by
 * the distances themselves, so the curve stays smooth on a coarse grid. A clip path applies in the
 * same frame it is set, with nothing to load or decode, so glass that moves never flickers, in any
 * browser.
 * Docs: https://airflib.com/docs/lib#liquid-outline
 */
import { type GlassPane, sheetDistance } from "./liquid-shape";

/** Corners of a cell as column and row offsets: top left, top right, bottom right, bottom left. */
const CORNER_COL = [0, 1, 1, 0] as const;
const CORNER_ROW = [0, 0, 1, 1] as const;
const TOP_LEFT = 0;
const TOP_RIGHT = 1;
const BOTTOM_RIGHT = 2;
const BOTTOM_LEFT = 3;
/** Cell edges, each by the two corners it joins. */
const TOP = 0;
const RIGHT = 1;
const BOTTOM = 2;
const LEFT = 3;
const EDGES = [
  [TOP_LEFT, TOP_RIGHT],
  [TOP_RIGHT, BOTTOM_RIGHT],
  [BOTTOM_LEFT, BOTTOM_RIGHT],
  [TOP_LEFT, BOTTOM_LEFT],
] as const;
/** Which edges each pattern of inside corners joins (bit n set: corner n is inside). */
const SEGMENTS: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[LEFT, TOP]],
  [[TOP, RIGHT]],
  [[LEFT, RIGHT]],
  [[RIGHT, BOTTOM]],
  [
    [LEFT, TOP],
    [RIGHT, BOTTOM],
  ],
  [[TOP, BOTTOM]],
  [[LEFT, BOTTOM]],
  [[BOTTOM, LEFT]],
  [[BOTTOM, TOP]],
  [
    [TOP, RIGHT],
    [BOTTOM, LEFT],
  ],
  [[BOTTOM, RIGHT]],
  [[RIGHT, LEFT]],
  [[RIGHT, TOP]],
  [[TOP, LEFT]],
  [],
];
const SADDLE_A = 5;
const SADDLE_B = 10;
const ALL_INSIDE = 15;
const DECIMALS = 1;
const HALF = 0.5;
/** Any value at or past this is outside, by at least a sample's worth. */
export const OUTSIDE = 1;

/** The sheet cut to its panes, as a `clip-path`; with no pane on it, nothing shows. */
export function sheetClip(
  panes: readonly GlassPane[],
  sheet: { width: number; height: number; merge: number; step: number },
): string {
  const outline = sheetOutline(outlineGrid(panes, sheet));
  return outline ? `path(evenodd, "${outline}")` : "inset(50%)";
}

/** The field sampled on a coarse grid: sample (col, row) lies at (col × step, row × step) CSS px. */
export interface OutlineGrid {
  cols: number;
  rows: number;
  step: number;
  values: Float32Array;
  /** The samples that can be inside, inclusive (outside it every value is outside): the rest is skipped. */
  window: { left: number; top: number; right: number; bottom: number };
}

/**
 * Samples the joined field of `panes` on a grid of `step` CSS px over the sheet, only around the
 * panes (everything else is outside): a few thousand points, a fraction of a millisecond.
 */
export function outlineGrid(
  panes: readonly GlassPane[],
  options: {
    width: number;
    height: number;
    merge: number;
    step: number;
    /** A field of your own over the same panes; else every pane runs together by `merge`. */
    distance?: (x: number, y: number) => number;
  },
): OutlineGrid {
  const { width, height, merge, step } = options;
  const distance =
    options.distance ?? ((x: number, y: number) => sheetDistance(x, y, panes, merge));
  const cols = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;
  const values = new Float32Array(cols * rows).fill(OUTSIDE);
  if (panes.length === 0) {
    return {
      cols,
      rows,
      step,
      values,
      window: { left: 0, top: 0, right: -1, bottom: -1 },
    };
  }
  const reach = (pane: GlassPane) =>
    merge +
    Math.abs(pane.stretch?.amount ?? 0) * Math.max(pane.width, pane.height) +
    step;
  const from = (value: number, size: number) =>
    Math.min(Math.max(Math.floor(value / step), 0), size - 1);
  const left = from(Math.min(...panes.map((pane) => pane.x - reach(pane))), cols);
  const top = from(Math.min(...panes.map((pane) => pane.y - reach(pane))), rows);
  const right = from(
    Math.max(...panes.map((pane) => pane.x + pane.width + reach(pane))) + step,
    cols,
  );
  const bottom = from(
    Math.max(...panes.map((pane) => pane.y + pane.height + reach(pane))) + step,
    rows,
  );
  for (let row = top; row <= bottom; row++) {
    for (let col = left; col <= right; col++) {
      values[row * cols + col] = Math.min(distance(col * step, row * step), OUTSIDE);
    }
  }
  return { cols, rows, step, values, window: { left, top, right, bottom } };
}

/** The outline as path data in CSS px from the sheet's top-left corner; empty when there is no glass. */
export function sheetOutline(grid: OutlineGrid): string {
  const cols = grid.cols + 1;
  const rows = grid.rows + 1;
  // Sample (col, row) here is grid sample (col − 1, row − 1): one ring past each side, so every
  // contour closes.
  const value = (col: number, row: number): number => {
    const x = col - 1;
    const y = row - 1;
    if (x < 0 || y < 0 || x >= grid.cols || y >= grid.rows) return OUTSIDE;
    return grid.values[y * grid.cols + x] ?? OUTSIDE;
  };
  const position = (col: number, row: number): readonly [number, number] => [
    (col - 1) * grid.step,
    (row - 1) * grid.step,
  ];

  // A crossing is keyed by the cell edge it lies on, so neighbouring cells share it.
  const points = new Map<number, string>();
  const links = new Map<number, number[]>();
  const edgeKey = (col: number, row: number, first: number, second: number) => {
    const across = CORNER_ROW[first] === CORNER_ROW[second];
    const keyCol = col + Math.min(CORNER_COL[first] ?? 0, CORNER_COL[second] ?? 0);
    const keyRow = row + Math.min(CORNER_ROW[first] ?? 0, CORNER_ROW[second] ?? 0);
    return (keyRow * (cols + 1) + keyCol) * 2 + (across ? 0 : 1);
  };

  // Declared once: a function declared inside the loop would be made again for every cell.
  const crossing = (
    col: number,
    row: number,
    edge: number,
    corner: readonly number[],
  ): number => {
    const [first, second] = EDGES[edge] ?? EDGES[TOP];
    const key = edgeKey(col, row, first, second);
    if (points.has(key)) return key;
    const near = corner[first] ?? 0;
    const far = corner[second] ?? 0;
    const share = near === far ? HALF : near / (near - far);
    const [x1, y1] = position(col + CORNER_COL[first], row + CORNER_ROW[first]);
    const [x2, y2] = position(col + CORNER_COL[second], row + CORNER_ROW[second]);
    const x = x1 + (x2 - x1) * share;
    const y = y1 + (y2 - y1) * share;
    points.set(key, `${x.toFixed(DECIMALS)} ${y.toFixed(DECIMALS)}`);
    return key;
  };

  // Only around the window can a cell cross the outline (here each sample sits one further on).
  const { window } = grid;
  for (
    let row = Math.max(window.top, 0);
    row <= Math.min(window.bottom + 2, rows);
    row++
  ) {
    for (
      let col = Math.max(window.left, 0);
      col <= Math.min(window.right + 2, cols);
      col++
    ) {
      const topLeft = value(col, row);
      const topRight = value(col + 1, row);
      const bottomRight = value(col + 1, row + 1);
      const bottomLeft = value(col, row + 1);
      const pattern =
        (topLeft < 0 ? 1 : 0) |
        (topRight < 0 ? 1 << TOP_RIGHT : 0) |
        (bottomRight < 0 ? 1 << BOTTOM_RIGHT : 0) |
        (bottomLeft < 0 ? 1 << BOTTOM_LEFT : 0);
      // Nearly every cell is all outside or all inside: nothing to trace there.
      if (pattern === 0 || pattern === ALL_INSIDE) continue;
      const corner = [topLeft, topRight, bottomRight, bottomLeft] as const;
      let segments = SEGMENTS[pattern] ?? [];
      // A saddle: the cell's middle decides whether its two inside corners join through it.
      if (pattern === SADDLE_A || pattern === SADDLE_B) {
        const middle = corner.reduce((sum, distance) => sum + distance, 0);
        if (middle < 0) {
          segments = SEGMENTS[pattern === SADDLE_A ? SADDLE_B : SADDLE_A] ?? [];
        }
      }
      for (const [fromEdge, toEdge] of segments) {
        const from = crossing(col, row, fromEdge, corner);
        const to = crossing(col, row, toEdge, corner);
        links.set(from, [...(links.get(from) ?? []), to]);
        links.set(to, [...(links.get(to) ?? []), from]);
      }
    }
  }
  return trace(points, links);
}

/** Walks the linked crossings into closed loops: one subpath per piece of glass. */
function trace(points: Map<number, string>, links: Map<number, number[]>): string {
  const done = new Set<number>();
  let path = "";
  for (const start of links.keys()) {
    if (done.has(start)) continue;
    const loop: string[] = [];
    let current: number | undefined = start;
    while (current !== undefined && !done.has(current)) {
      done.add(current);
      loop.push(points.get(current) ?? "");
      current = (links.get(current) ?? []).find((next) => !done.has(next));
    }
    if (loop.length > 2) path += `M${loop.join("L")}Z`;
  }
  return path;
}
