/**
 * The public types of Liquid material.
 * Docs: https://airflib.com/components/liquid-material
 */
import type { ComponentPropsWithRef } from "react";

import type { BlockStyle } from "../../lib/css-variables";

/** Tint and rim for a light or a dark page. */
export type LiquidMaterialTone = "light" | "dark";

/**
 * What the pane is made of: `glass`, which bends what lies behind it with a thin rainbow
 * (live in Chromium, a picture of the page elsewhere); `frosted`, the same glass, its rim of light
 * and veil, frosting what lies behind live in every browser but bending nothing; `solid`, a flat
 * opaque fill.
 */
export type LiquidMaterialKind = "solid" | "frosted" | "glass";

export interface LiquidMaterialProps extends Omit<ComponentPropsWithRef<"div">, "style"> {
  /** Inline style; its CSS tokens go in as they are, with no cast. @default undefined */
  style?: BlockStyle;
  /**
   * Corner radius in px; past half the height it is a pill. A `border-radius` from your CSS shapes
   * the glass too. @default 24
   */
  radius?: number;
  /**
   * A frame for panes: it draws no glass of its own, but one sheet under every `LiquidMaterial` inside
   * it, and panes brought close flow together like liquid. The glass settings below are the
   * group's; a pane inside takes only its shape. @default false
   */
  group?: boolean;
  /**
   * In a group: how close two panes come, in px, before they start to flow together. A neck forms
   * between them and thickens as they near, as two drops of water meet; 0 joins them only when they
   * touch. @default 20
   */
  gravity?: number;
  /** Glass: how far the edge bends what lies behind it, at its strongest, in px. @default 40 */
  refraction?: number;
  /**
   * Glass: depth, 0–100, how thick the glass looks and how far in from the edge it bends. 0 is a thin rim
   * with a clear middle, 50 bends all the way to the middle, 100 is a lens with no flat spot. Relative
   * to the glass's size, so a button and a panel agree. @default 50
   */
  depth?: number;
  /**
   * Highlight, 0–100: how bright the rim light is, or on Frosted how deep its dip reads; 0 is none.
   * Unset, Frosted takes 25. @default 100
   */
  highlight?: number;
  /** Glass: 0–100, how far red, green and blue split where the edge bends, a thin rainbow. @default 30 */
  dispersion?: number;
  /** Glass: colour lift of what is behind, 1 = none. @default 1.5 */
  saturation?: number;
  /**
   * 0–1: how much the glass gives. The pane is always exactly where you put it; its glass stretches
   * along the way it moves, the faster the more, squashes and jiggles back into shape when it stops,
   * as a drop of water does, and swells evenly under a press. 0 is rigid. @default 0.6
   */
  elasticity?: number;
  /**
   * Frost, 0–100: how matte the glass is, from a breath of blur (0) to fully matte (100). Unset,
   * Frosted takes 52. @default 20
   */
  frost?: number;
  /** What the pane is made of (see `LiquidMaterialKind`); the group's material is its panes'. @default "glass" */
  material?: LiquidMaterialKind;
  /** Tint and rim light for a light or a dark page. @default "light" */
  tone?: LiquidMaterialTone;
  /**
   * Your own sound (`lib/use-sound`, silent as shipped) when a pane is pressed and when it is let
   * go; a pane of a group follows its group.
   * @default true
   */
  sound?: boolean;
}
