/**
 * createLensFeed: hands Chromium's live filter (lib/liquid-filter) each new lens (lib/liquid-field)
 * as a picture, and the surface its shape. The lens's alpha is the glass's shape, so the same
 * picture masks the surface, and nothing else cuts it: Chromium clips a backdrop filter only to a
 * clip path's box, and a clip path's curve can drop the lens filter altogether. A new picture is
 * decoded before it is shown, then mask and lens change in one frame: the glass never blinks for
 * the frames a browser takes to decode. The lens holds only the area round the panes, and the
 * surface and the filter are moved onto that area with it: the filter's work each frame is the
 * glass's size, not the sheet's.
 * Docs: https://airflib.com/docs/lib#liquid-lens
 */
import type { RefObject } from "react";

import type { GlassMaps } from "./liquid-field";

export interface LensFeed {
  /** Shows a new lens; its alpha is the surface's shape. `bleed`: how far past it the filter reads, in px. */
  show: (maps: GlassMaps, bleed: number) => void;
  /** Called each frame: hands the latest lens to a filter that mounted after it was drawn. */
  sync: () => void;
  /** The glass stopped bending (its material changed): takes the lens's mask off the surface. */
  stop: () => void;
}

export function createLensFeed(
  surfaceRef: RefObject<HTMLDivElement | null>,
  lensRef: RefObject<SVGFEImageElement | null>,
): LensFeed {
  const encoder = document.createElement("canvas");
  let shown = "";
  // Where the lens shown lies: a filter mounted anew is sized to it too.
  let shownBox: Box = { x: 0, y: 0, width: 0, height: 0 };
  let shownBleed = 0;
  let drawnOrder = 0;
  let shownOrder = 0;

  return {
    show(maps, bleed) {
      const url = encode(encoder, maps);
      const box = {
        x: maps.left / maps.scale,
        y: maps.top / maps.scale,
        width: maps.width / maps.scale,
        height: maps.height / maps.scale,
      };
      const order = ++drawnOrder;
      const image = new Image();
      image.src = url;
      void image
        .decode()
        .catch(() => undefined)
        .then(() => {
          // An older picture decoded late never replaces a newer one already shown.
          if (order < shownOrder) return;
          shownOrder = order;
          shown = url;
          shownBox = box;
          shownBleed = bleed;
          const surface = surfaceRef.current;
          if (surface) placeSurface(surface, box, bleed);
          surface?.style.setProperty("mask-image", `url("${url}")`);
          surface?.style.removeProperty("clip-path");
          // Shown only now: the box reaches past the glass, and only the mask cuts it to shape.
          surface?.setAttribute("data-ready", "");
          const lens = lensRef.current;
          if (lens) placeFilter(lens, box, bleed);
          lens?.setAttribute("href", url);
        });
    },
    stop() {
      // A lens still decoding is never shown after this.
      shownOrder = ++drawnOrder;
      shown = "";
      const surface = surfaceRef.current;
      surface?.style.removeProperty("mask-image");
      for (const property of SURFACE_BOX) surface?.style.removeProperty(property);
    },
    sync() {
      const lens = lensRef.current;
      if (lens && shown !== "" && lens.getAttribute("href") !== shown) {
        placeFilter(lens, shownBox, shownBleed);
        lens.setAttribute("href", shown);
      }
    },
  };
}

/** The surface's own box, set while it carries a lens; the stylesheet's own box otherwise. */
const SURFACE_BOX = ["inset", "inline-size", "block-size"] as const;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The surface over the lens's area, reaching `bleed` past it, for the filter reads past its edge. */
function placeSurface(surface: HTMLElement, box: Box, bleed: number) {
  surface.style.setProperty(
    "inset",
    `${px(box.y - bleed)} auto auto ${px(box.x - bleed)}`,
  );
  surface.style.setProperty("inline-size", px(box.width + bleed * 2));
  surface.style.setProperty("block-size", px(box.height + bleed * 2));
}

/** The filter's region, the surface's box, and the lens inside it, `bleed` in from its edge. */
function placeFilter(lens: SVGFEImageElement, box: Box, bleed: number) {
  const filter = lens.parentElement;
  filter?.setAttribute("width", String(box.width + bleed * 2));
  filter?.setAttribute("height", String(box.height + bleed * 2));
  lens.setAttribute("x", String(bleed));
  lens.setAttribute("y", String(bleed));
  lens.setAttribute("width", String(box.width));
  lens.setAttribute("height", String(box.height));
}

function px(value: number): string {
  return `${String(value)}px`;
}

function encode(canvas: HTMLCanvasElement, maps: GlassMaps): string {
  canvas.width = maps.width;
  canvas.height = maps.height;
  // Kept in memory, not on the graphics card: written and read back every frame the glass moves,
  // which on the card waits for it each time.
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return "";
  const image = context.createImageData(maps.width, maps.height);
  image.data.set(maps.lens);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}
