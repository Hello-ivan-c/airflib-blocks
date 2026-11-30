/**
 * createLensFeed: hands Chromium's live filter (lib/liquid-filter) each new lens (lib/liquid-field)
 * as a picture, and the surface its shape. The lens's alpha is the glass's shape, so the same
 * picture masks the surface, and nothing else cuts it: Chromium clips a backdrop filter only to a
 * clip path's box, and a clip path's curve can drop the lens filter altogether. A new picture is
 * decoded before it is shown, then mask and lens change in one frame: the glass never blinks for
 * the frames a browser takes to decode.
 * Docs: https://airflib.com/docs/lib#liquid-lens
 */
import type { RefObject } from "react";

import type { GlassMaps } from "./liquid-field";

export interface LensFeed {
  /** Shows a new lens; its alpha is the surface's shape. */
  show: (maps: GlassMaps) => void;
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
  let drawnOrder = 0;
  let shownOrder = 0;

  return {
    show(maps) {
      const url = encode(encoder, maps);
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
          const surface = surfaceRef.current;
          surface?.style.setProperty("mask-image", `url("${url}")`);
          surface?.style.removeProperty("clip-path");
          // Shown only now: the box reaches past the glass, and only the mask cuts it to shape.
          surface?.setAttribute("data-ready", "");
          lensRef.current?.setAttribute("href", url);
        });
    },
    stop() {
      // A lens still decoding is never shown after this.
      shownOrder = ++drawnOrder;
      shown = "";
      surfaceRef.current?.style.removeProperty("mask-image");
    },
    sync() {
      const lens = lensRef.current;
      if (lens && shown !== "" && lens.getAttribute("href") !== shown) {
        lens.setAttribute("href", shown);
      }
    },
  };
}

function encode(canvas: HTMLCanvasElement, maps: GlassMaps): string {
  canvas.width = maps.width;
  canvas.height = maps.height;
  const context = canvas.getContext("2d");
  if (!context) return "";
  const image = context.createImageData(maps.width, maps.height);
  image.data.set(maps.lens);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png");
}
