/**
 * mosaicPicture: a picture made ready for a mosaic (lib/mosaic-gl), on the main thread, once: drawn
 * to cover a box as `object-fit: cover` would (the same crop the page's own image shows), sharp at
 * the box's size, and as small samples, shrunk by halves so each is the average of what it covers.
 * From the samples, `tileColours` gives the picture's colour at every level of detail, laid out by
 * `mosaicLayout`: the finest a tile a dot, each next one in tiles twice as large, all centred on
 * the box, so a coarse tile is exactly four of the finer ones. A dot shows the colour of the tile
 * it lies in at the level of detail the picture has come to: coarse first, as a progressive image.
 * Docs: https://airflib.com/docs/lib#mosaic-picture
 */

/** Something with a size, in px. */
export interface Extent {
  width: number;
  height: number;
}

/** Where a picture lands in a box it covers, keeping its shape and centred, in the box's px. */
export interface Placement extends Extent {
  x: number;
  y: number;
}

/** The picture sharp at the box's size, and shrunk to one pixel a cell. */
export interface MosaicImage {
  sharp: HTMLCanvasElement;
  cells: HTMLCanvasElement;
}

/** One level of detail: its tile, in box px, how many tiles it has, and its first row in the atlas. */
export interface MosaicLevel {
  tile: number;
  columns: number;
  rows: number;
  row: number;
}

/** Every level, finest (a tile a dot) first, and the atlas that holds a texel for each tile. */
export interface MosaicLayout {
  levels: MosaicLevel[];
  atlas: Extent;
}

/** The most levels a mosaic has (lib/mosaic-shader loops over this many). */
export const MAX_LEVELS = 7;
/**
 * The coarsest tiles are about this many across the box's shorter side: one, so a generation's
 * first passes show little more than the picture's colours, as little as they really know.
 */
const COARSEST_ACROSS = 1;

/** The most one draw may shrink: more, and the browser skips pixels instead of averaging. */
const SHRINK_MOST = 2;
/** Red, green, blue and alpha: the bytes of one pixel. */
const CHANNELS = 4;
const HALF = 0.5;

/** Where a picture of one size lands to cover a box, centred, as `object-fit: cover` puts it. */
export function coverPlacement(picture: Extent, box: Extent): Placement {
  const scale = Math.max(box.width / picture.width, box.height / picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height };
}

/** How many cells of a size it takes to cover a box, across and down; a cell part-in counts. */
export function cellsFor(box: Extent, cell: number): Extent {
  return {
    width: Math.max(1, Math.ceil(box.width / cell)),
    height: Math.max(1, Math.ceil(box.height / cell)),
  };
}

/**
 * The levels for a box whose dots are `cell` box px apart: the finest a tile a dot, each next one
 * twice as large, up to about one tile across the shorter side. Each is centred on the box
 * with an even count of tiles across and down, so a tile is exactly four of the next finer ones;
 * the tiles at the edges may reach past the box.
 */
export function mosaicLayout(box: Extent, cell: number): MosaicLayout {
  const shorter = Math.min(box.width, box.height);
  const count = Math.min(
    MAX_LEVELS,
    1 + Math.max(0, Math.round(Math.log2(shorter / (COARSEST_ACROSS * cell)))),
  );
  const levels: MosaicLevel[] = [];
  let row = 0;
  let widest = 1;
  for (let level = 0; level < count; level += 1) {
    const tile = cell * SHRINK_MOST ** level;
    const columns = 2 * Math.ceil(box.width / 2 / tile);
    const rows = 2 * Math.ceil(box.height / 2 / tile);
    levels.push({ tile, columns, rows, row });
    row += rows;
    widest = Math.max(widest, columns);
  }
  return { levels, atlas: { width: widest, height: row } };
}

/**
 * The colour of every tile at every level, one RGBA texel a tile at its place in the atlas: the
 * average of the samples (`sample` box px each, laid from the box's top left) whose centres lie in
 * the tile. A tile reaching past the box averages the part inside it; one wholly outside takes the
 * nearest sample.
 */
export function tileColours(
  samples: Uint8ClampedArray,
  counted: Extent,
  sample: number,
  box: Extent,
  layout: MosaicLayout,
): Uint8Array {
  const atlas = new Uint8Array(layout.atlas.width * layout.atlas.height * CHANNELS);
  for (const { tile, columns, rows, row: first } of layout.levels) {
    const left = box.width / 2 - (columns / 2) * tile;
    const top = box.height / 2 - (rows / 2) * tile;
    for (let row = 0; row < rows; row += 1) {
      const down = spanOf(top + row * tile, tile, sample, counted.height);
      for (let column = 0; column < columns; column += 1) {
        const across = spanOf(left + column * tile, tile, sample, counted.width);
        const into = ((first + row) * layout.atlas.width + column) * CHANNELS;
        atlas.set(averageOf(samples, counted, across, down), into);
      }
    }
  }
  return atlas;
}

/** Every tile's colour from samples drawn on a canvas; undefined if the page may not read them (CORS). */
export function tileColoursOf(
  samples: HTMLCanvasElement,
  sample: number,
  box: Extent,
  layout: MosaicLayout,
): Uint8Array | undefined {
  try {
    const context = samples.getContext("2d");
    if (!context) return undefined;
    const pixels = context.getImageData(0, 0, samples.width, samples.height).data;
    return tileColours(pixels, samples, sample, box, layout);
  } catch {
    return undefined;
  }
}

/** The average colour of the samples in a span across and down, one byte a channel. */
function averageOf(
  samples: Uint8ClampedArray,
  counted: Extent,
  across: Span,
  down: Span,
): number[] {
  const sum = [0, 0, 0, 0];
  for (let y = down.first; y <= down.last; y += 1) {
    for (let x = across.first; x <= across.last; x += 1) {
      const at = (y * counted.width + x) * CHANNELS;
      sum.forEach((total, channel) => {
        sum[channel] = total + (samples[at + channel] ?? 0);
      });
    }
  }
  const count = (across.last - across.first + 1) * (down.last - down.first + 1);
  return sum.map((total) => Math.round(total / count));
}

/** The first and last sample, both counted, along one side. */
interface Span {
  first: number;
  last: number;
}

/**
 * The samples whose centres lie in a stretch `size` long from `from` (box px), kept to the `count`
 * there are; at least one, the nearest.
 */
function spanOf(from: number, size: number, sample: number, count: number): Span {
  const keep = (index: number) => Math.min(count - 1, Math.max(0, index));
  // A sample's centre lies half a sample past its start.
  const first = keep(Math.ceil(from / sample - HALF));
  const last = keep(Math.ceil((from + size) / sample - HALF) - 1);
  return { first, last: Math.max(first, last) };
}

/**
 * The picture (of its own `size`) at one pixel a `cell` of the box, drawn straight from it. For a
 * small preview, which is no bigger than its cells and needs no averaging.
 */
export function drawCells(
  picture: CanvasImageSource,
  size: Extent,
  box: Extent,
  cell: number,
): HTMLCanvasElement {
  const canvas = canvasOf(cellsFor(box, cell));
  const place = coverPlacement(size, box);
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.drawImage(
    picture,
    place.x / cell,
    place.y / cell,
    place.width / cell,
    place.height / cell,
  );
  solidEdges(context, { width: box.width / cell, height: box.height / cell });
  return canvas;
}

/**
 * The picture (of its own `size`) sharp at the box's size and at one pixel a `cell` (box px). A
 * browser that will not let the page read the picture (another site's, served without CORS) still
 * draws it here; it refuses when the colours are read, and `tileColoursOf` says so.
 */
export function drawMosaic(
  picture: CanvasImageSource,
  size: Extent,
  box: Extent,
  cell: number,
): MosaicImage {
  const sharp = canvasOf(cellsFor(box, 1));
  const place = coverPlacement(size, box);
  sharp.getContext("2d")?.drawImage(picture, place.x, place.y, place.width, place.height);

  // By halves, then the rest of the way: no draw shrinks by more than half.
  let cells = sharp;
  let drawnCell = 1;
  while (cell / drawnCell > SHRINK_MOST) {
    cells = shrink(cells, drawnCell, drawnCell * SHRINK_MOST, box);
    drawnCell *= SHRINK_MOST;
  }
  return { sharp, cells: shrink(cells, drawnCell, cell, box) };
}

/**
 * The picture shrunk: its pixel is `toCell` box px where the one it is drawn from has `fromCell`.
 * The drawn size may end in a part-pixel, so every pixel keeps to its own cell of the box.
 */
function shrink(
  from: HTMLCanvasElement,
  fromCell: number,
  toCell: number,
  box: Extent,
): HTMLCanvasElement {
  const canvas = canvasOf(cellsFor(box, toCell));
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.imageSmoothingQuality = "high";
  const scale = fromCell / toCell;
  context.drawImage(from, 0, 0, from.width * scale, from.height * scale);
  solidEdges(context, { width: box.width / toCell, height: box.height / toCell });
  return canvas;
}

/**
 * Where the box ends inside the last pixel across or down, that pixel is only partly drawn, and
 * partly clear: it takes the colour of the whole one before it, as a texture clamps at its edge,
 * so the last cells are as solid as the rest. Copied unsmoothed: smoothing would blend the copy
 * with the clear beyond it.
 */
function solidEdges(context: CanvasRenderingContext2D, covered: Extent): void {
  const { canvas } = context;
  const whole = { width: Math.floor(covered.width), height: Math.floor(covered.height) };
  context.imageSmoothingEnabled = false;
  if (whole.width > 0 && whole.width < canvas.width) {
    const rest = canvas.width - whole.width;
    context.drawImage(
      canvas,
      whole.width - 1,
      0,
      1,
      canvas.height,
      whole.width,
      0,
      rest,
      canvas.height,
    );
  }
  if (whole.height > 0 && whole.height < canvas.height) {
    const rest = canvas.height - whole.height;
    context.drawImage(
      canvas,
      0,
      whole.height - 1,
      canvas.width,
      1,
      0,
      whole.height,
      canvas.width,
      rest,
    );
  }
}

function canvasOf(size: Extent): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  return canvas;
}
