/**
 * parseColor: any CSS colour as numbers, for code that hands colours to a canvas or a shader. The
 * browser reads it, so names, hex, `hsl()`, `oklch()` and `color-mix()` all work as they do in CSS.
 * Docs: https://airflib.com/docs/lib#css-color
 */

/** Red, green and blue 0–255, alpha 0–1. */
export type Rgba = readonly [number, number, number, number];

/** `rgba(r, g, b, a)` or `rgb(r, g, b)`, as a canvas writes a colour back. */
const RGB_TEXT = /rgba?\(([^)]+)\)/;
const HEX_TEXT = /^#([0-9a-f]{6})$/i;
const HEX = 16;
const BYTE_BITS = 8;
const BYTE_MASK = 0xff;
const ALPHA = 3;
const TRANSPARENT: Rgba = [0, 0, 0, 0];

let reader: CanvasRenderingContext2D | null | undefined;

/** Any CSS colour, as the browser resolves it; transparent where there is no canvas to ask. */
export function parseColor(text: string): Rgba {
  reader ??= document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  });
  if (!reader || text.trim() === "") return TRANSPARENT;
  reader.fillStyle = "#000";
  reader.fillStyle = text.trim();
  const resolved = reader.fillStyle;
  const hex = HEX_TEXT.exec(resolved)?.[1];
  if (hex !== undefined) {
    const value = Number.parseInt(hex, HEX);
    return [
      (value >> (BYTE_BITS * 2)) & BYTE_MASK,
      (value >> BYTE_BITS) & BYTE_MASK,
      value & BYTE_MASK,
      1,
    ];
  }
  const channels = RGB_TEXT.exec(resolved)?.[1];
  // `oklch()`, `lab()` and `color()` come back in their own words: those are painted and read.
  if (channels === undefined) return paintedColor(reader);
  const parts = channels.split(",").map(Number);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[ALPHA] ?? 1];
}

/** The fill as one pixel shows it. */
function paintedColor(canvas: CanvasRenderingContext2D): Rgba {
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = canvas.getImageData(0, 0, 1, 1).data;
  return [red, green, blue, alpha / BYTE_MASK];
}
