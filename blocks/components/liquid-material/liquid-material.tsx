/**
 * Liquid material: a material for any element, glass, frosted or solid. Glass is Apple's liquid
 * glass: its edge bends what lies behind it, the bend splits into a thin rainbow, and a rim of light
 * follows its shape; frosted blurs what lies behind; solid is a flat fill. In a group, panes brought
 * close flow together like liquid. Wrap any content; move the panes and the material follows.
 * Docs: https://airflib.com/components/liquid-material
 */
"use client";

import {
  createContext,
  type RefObject,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
} from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { lensBleed, LiquidFilter } from "../../lib/liquid-filter";
import {
  depthShare,
  elasticityShare,
  frostPx,
  gravityPx,
  PERCENT,
  refractionPx,
  saturationFactor,
} from "../../lib/liquid-scale";
import type { LiquidGlassOptions } from "../../lib/liquid-glass-options";
import { useLiquidGlass } from "../../lib/use-liquid-glass";
import { useEased } from "../../lib/use-eased";
import { useMergedRef } from "../../lib/use-merged-ref";
import { useHoldSound } from "../../lib/use-hold-sound";
import { useSound } from "../../lib/use-sound";
import type { LiquidMaterialProps, LiquidMaterialKind } from "./liquid-material.types";
import "./liquid-material.css";

// ── Constants ─────────────────────────────

const PREFIX = "liquid-material";
// Every setting is a share, 0–100 (lib/liquid-scale turns each into what the glass is drawn with).
const REFRACTION_DEFAULT = 50;
const DISPERSION_DEFAULT = 30;
const SATURATION_DEFAULT = 33;
const ELASTICITY_DEFAULT = 60;
const DEPTH_DEFAULT = 50;
/** Frost, in percent (lib/liquid-scale): each material has its own. */
const FROST_DEFAULT = { solid: 20, frosted: 52, glass: 20 } as const;
const GRAVITY_DEFAULT = 20;
/** How long one material takes to turn into another, in ms (the stylesheet's --liquid-material-switch). */
const SWITCH_MS = 300;

/** A group's panes register here, so its one sheet of glass knows where each of them is. */
const GroupContext = createContext<((pane: HTMLElement) => () => void) | null>(null);

// ── Types ─────────────────────────────────

/** The settings a customer gives the sheet: each may be unset, and falls back to its default. */
type SheetSettings = {
  [Setting in "refraction" | "depth" | "dispersion" | "saturation" | "elasticity"]:
    LiquidMaterialProps[Setting] | undefined;
} & { frost: number };

// ── Component ─────────────────────────────

export function LiquidMaterial({
  radius,
  group = false,
  gravity = GRAVITY_DEFAULT,
  refraction,
  depth,
  dispersion,
  frost,
  highlight,
  saturation,
  elasticity,
  material = "glass",
  tone = "light",
  sound = true,
  className,
  style,
  children,
  ref,
  ...rest
}: LiquidMaterialProps) {
  const register = useContext(GroupContext);
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRef(own, ref);
  const panes = useRef(new Set<HTMLElement>());
  const panesOf = useCallback(
    () => (group ? [...panes.current] : own.current ? [own.current] : []),
    [group],
  );
  const addPane = useCallback((pane: HTMLElement) => {
    panes.current.add(pane);
    return () => {
      panes.current.delete(pane);
    };
  }, []);
  const inGroup = register !== null && !group;
  // Unset, a setting takes its material's own default, and eases there as the material changes.
  const matte = useEased(frost ?? FROST_DEFAULT[material], SWITCH_MS);
  useLayoutEffect(() => {
    const pane = own.current;
    return inGroup && pane ? register(pane) : undefined;
  }, [inGroup, register]);
  // The sheet sounds its panes being pressed (in a group, only a pane is glass).
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  useHoldSound(own, sound && !inGroup, {
    press: useSound("drop-press"),
    release: useSound("drop-release"),
    within: group ? `.${PREFIX}__pane` : undefined,
  });

  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
    ...(highlight === undefined
      ? {}
      : { [`--${PREFIX}-rim`]: Math.min(Math.max(highlight, 0), PERCENT) / PERCENT }),
    // Frost is the same matte in every browser: where the glass cannot bend the page, too.
    [`--${PREFIX}-frost`]: `${String(frostPx(matte))}px`,
  };
  // A pane of a group is only a shape: the group's sheet draws its glass.
  if (inGroup) {
    return (
      <div
        {...rest}
        ref={merged}
        className={className ? `${PREFIX}__pane ${className}` : `${PREFIX}__pane`}
        style={rootStyle}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      {...rest}
      ref={merged}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-tone={tone}
      data-material={material}
      data-kind={group ? "group" : "pane"}
    >
      <Sheet
        sheetRef={own}
        panesOf={panesOf}
        merge={group ? gravityPx(gravity) : 0}
        material={material}
        settings={{ refraction, depth, dispersion, frost: matte, saturation, elasticity }}
      />
      {group ? <GroupContext value={addPane}>{children}</GroupContext> : children}
    </div>
  );
}

// ── Internals ─────────────────────────────

/** The glass itself, under the content: the bent backdrop, the tint and the rim light. */
function Sheet({
  sheetRef,
  panesOf,
  merge,
  material,
  settings,
}: {
  sheetRef: RefObject<HTMLElement | null>;
  panesOf: () => readonly HTMLElement[];
  merge: number;
  material: LiquidMaterialKind;
  settings: SheetSettings;
}) {
  const filterId = `${PREFIX}-${useId().replace(/:/g, "")}`;
  // Only Glass bends and splits colour; switching material eases them in or out.
  const glass = material === "glass";
  const refraction = useEased(
    glass ? refractionPx(settings.refraction ?? REFRACTION_DEFAULT) : 0,
    SWITCH_MS,
  );
  const dispersion = useEased(
    glass ? (settings.dispersion ?? DISPERSION_DEFAULT) / PERCENT : 0,
    SWITCH_MS,
  );
  // A dip has no depth to set: only Glass takes the prop.
  const depth = useEased(
    material === "frosted" ? DEPTH_DEFAULT : (settings.depth ?? DEPTH_DEFAULT),
    SWITCH_MS,
  );
  const options: LiquidGlassOptions = {
    merge,
    material,
    refraction,
    dispersion,
    saturation: saturationFactor(settings.saturation ?? SATURATION_DEFAULT),
    elasticity: elasticityShare(settings.elasticity ?? ELASTICITY_DEFAULT),
    depth: depthShare(depth),
    blur: frostPx(settings.frost),
  };
  const surfaceRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<SVGFEImageElement>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  const { tier } = useLiquidGlass(sheetRef, panesOf, options, {
    prefix: PREFIX,
    surfaceRef,
    lensRef,
    paintRef,
  });
  const lens = tier === "lens";
  const bleed = lensBleed(options);
  const surfaceStyle: CSSVariables | undefined = lens
    ? {
        [`--${PREFIX}-filter`]: `url(#${filterId})`,
        [`--${PREFIX}-bleed`]: `${String(bleed)}px`,
      }
    : undefined;

  return (
    <>
      <div className={`${PREFIX}__bounds`} aria-hidden="true">
        <div
          ref={surfaceRef}
          className={`${PREFIX}__surface`}
          data-tier={tier}
          style={surfaceStyle}
          aria-hidden="true"
        />
      </div>
      <canvas ref={paintRef} className={`${PREFIX}__paint`} aria-hidden="true" />
      {lens ? (
        <LiquidFilter
          id={filterId}
          lensRef={lensRef}
          refraction={options.refraction}
          dispersion={options.dispersion}
          blur={options.blur}
          saturation={options.saturation}
        />
      ) : null}
    </>
  );
}
