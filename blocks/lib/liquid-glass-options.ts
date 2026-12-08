/**
 * LiquidGlassOptions, LiquidGlassParts: what lib/use-liquid-glass takes from the block that draws
 * the glass: its settings, in numbers, and the elements it paints.
 * Docs: https://airflib.com/docs/lib#liquid-glass-options
 */
import type { RefObject } from "react";

export interface LiquidGlassOptions {
  /** How close panes come, in px, before they start to flow together. */
  merge: number;
  /** 0–2: how deep the glass bends, from a thin rim (0) to all the way to the middle (1) and past. */
  depth: number;
  /** The furthest the glass bends what is behind it, in px. */
  refraction: number;
  /** 0–1: how far the colours split where it bends. */
  dispersion: number;
  /** Frost, in px. */
  blur: number;
  /** Colour lift, 1 = none. */
  saturation: number;
  /** 0–1: how much the glass stretches, settles and swells. */
  elasticity: number;
  /**
   * `glass`: bends the page, live where the browser can (Chromium), else a picture of it
   * (lib/liquid-page). `frosted`: only frosts it, live (in Chromium through the same filter with no
   * bend, so its mask cuts the shape). `solid`: neither; the block fills it.
   */
  material: "solid" | "frosted" | "glass";
  /** How far panes' pictures blur where they meet, in px, so they run together; none if unset. */
  blend?: number;
}

/** The elements the hook paints, owned by the block that draws them. */
export interface LiquidGlassParts {
  /** The block's class prefix: its tint, outline and rim are read from `--<prefix>-tint`, `--<prefix>-outline` and `--<prefix>-rim`. */
  prefix: string;
  /** The clipped layer: bends (a live filter) or frosts the page behind. */
  surfaceRef: RefObject<HTMLDivElement | null>;
  /** The live filter's lens image. */
  lensRef: RefObject<SVGFEImageElement | null>;
  /** The graphics card's canvas: tint, rim and bent copies. */
  paintRef: RefObject<HTMLCanvasElement | null>;
}
