/**
 * The public types of Pixel image: its props, most of them the `<img>` attributes it passes on.
 * Docs: https://airflib.com/components/pixel-image
 */
import type { ComponentPropsWithRef, ReactNode } from "react";

import type { BlockStyle } from "../../lib/css-variables";
import type { MosaicDirection } from "../../lib/mosaic-travel";

/** Which way it all travels: the dots appearing, each rise of detail, the picture forming. */
export type PixelImageDirection = MosaicDirection;

export interface PixelImageProps extends Omit<
  ComponentPropsWithRef<"div">,
  "placeholder"
> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /**
   * The image's address, as on an `<img>`. Until it or `progress` is given, the block is an empty
   * plate; once it has loaded (and `progress`, if given, has reached 1), the dots swell into it.
   * @default undefined
   */
  src?: string | undefined;
  /**
   * How far the image has come, 0–1: a generation's progress, or a download's. Given, the dots
   * appear, the corner shows it in percent, and the picture forms only once it has reached 1.
   * @default undefined
   */
  progress?: number | undefined;
  /** What a screen reader calls the percent in the corner. @default "Loading image" */
  progressLabel?: string;
  /** What the image shows, for screen readers and search; leave empty for a decorative one. @default "" */
  alt?: string;
  /**
   * A tiny preview of the same image (a data URL, or a thumbnail a few dozen px across): the dots
   * take its colours while the image comes. Without it they are the page's ink until then. A new
   * one starts the picture over.
   * @default undefined
   */
  placeholder?: string;
  /** The image's own width and height, in px: the block keeps its shape before it loads. @default undefined */
  width?: number;
  /** See `width`. @default undefined */
  height?: number;
  /** Other sizes of the image, as `srcSet` on an `<img>`. @default undefined */
  srcSet?: string;
  /** How wide the image shows, as `sizes` on an `<img>`, for `srcSet`. @default undefined */
  sizes?: string;
  /**
   * Set `"anonymous"` for an image from another site that allows it (CORS): the dots need to read
   * its colours. Without CORS the dots stay the page's ink, and the loaded image fades in
   * instead of forming out of them.
   * @default undefined
   */
  crossOrigin?: "anonymous" | "use-credentials";
  /** When the browser fetches it, as `loading` on an `<img>`. @default "lazy" */
  loading?: "lazy" | "eager";
  /**
   * Which way it all travels: the dots appear, each rise of detail crosses and the picture forms
   * from the opposite side or corner across to this one.
   * @default "down-right"
   */
  direction?: PixelImageDirection;
  /**
   * Shows at once, with no dots, an image nobody had to wait for: one already
   * loaded when the block mounts (cached, or in the server's markup), loaded before the block was
   * scrolled into view, or given as a new `src` to a finished picture. An image that is still
   * loading while the block is on screen develops as ever, and so does any image with `progress`.
   * @default false
   */
  instant?: boolean;
  /** How big the dots are, in px: each sits in a square this size, the gaps between them growing with it; 2 at least. @default 10 */
  cell?: number;
  /**
   * Corner radius in pixels. Left out, the shared `--airflib-radius` applies wherever your page or a flow sets it, and 28 where nothing does.
   * @default 28
   */
  radius?: number;
  /**
   * Your own sound (`lib/use-sound`, silent as shipped): `useSound("wave-out")` on each press the
   * loading picture takes as a wave. @default true
   */
  sound?: boolean;
  /** Your content, written inside the tag: it lies over the image, as a caption or a Generate button would. */
  children?: ReactNode;
}
