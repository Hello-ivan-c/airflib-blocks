/**
 * useFoldScrub: scrub a fold (progress 0 → 1) with scroll, paint the waist and the
 * velocity strain on the root. The waist and the corners beside it are cut for the height the
 * root has now, again at every step and every change of its size.
 * Variables are written as `<prefix>-progress`, `-strain`, `-fold-gap`, `-notch` and
 * `-radius-right`.
 * Docs: https://airflib.com/docs/lib#use-fold-scrub
 */
"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { foldBand, type FoldBandState } from "./fold-band";
import { useScrollProgress } from "./use-scroll-progress";
import { useStableCallback } from "./use-stable-callback";
import { useVelocityStrain } from "./use-velocity-strain";
import { paintWaist, waistCut } from "./waist-cut";

// ── Constants ─────────────────────────────

const STRAIN = {
  max: 0.045,
  velocityRef: 3,
  follow: 18,
  velocityDecay: 14,
  deadzone: 0.75,
} as const;

export interface UseFoldScrubOptions {
  /** CSS variable prefix, for example `--mobile-search`. */
  prefix: string;
  /** Controlled state; when set, scroll does not drive the fold. */
  value?: FoldBandState | undefined;
  /** The current (controlled or internal) state. */
  state: FoldBandState;
  setState: (next: FoldBandState) => void;
  /** Where the scroll starts. */
  initial: FoldBandState;
  scrollTarget?: RefObject<HTMLElement | null> | undefined;
  /** Scroll px for progress 0 → 1. */
  foldAt: number;
  /** Corner radius in px when the block's prop sets it; otherwise `<prefix>-radius` is read from CSS. */
  radius: number | undefined;
  /** The radius until CSS has been read (the first, server-drawn frame). */
  defaultRadius: number;
  /** Kick the velocity strain on each progress write. */
  physics: boolean;
  /** How far the waist notch is cut into the plate, 0–1 (it eases as it is switched); 0 is a plain rounded card. */
  waist: number;
}

export function useFoldScrub({
  prefix,
  value,
  state,
  setState,
  initial,
  scrollTarget,
  foldAt,
  radius: radiusProp,
  defaultRadius,
  physics,
  waist,
}: UseFoldScrubOptions) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cutRef = useRef<HTMLSpanElement | null>(null);
  const progressRef = useRef(toProgress(initial));
  // Where the scroll has it, kept up while `value` holds the fold elsewhere: let go, it goes there.
  const scrolledRef = useRef(toProgress(initial));
  const heldRef = useRef(value !== undefined);
  // The radius a customer sets through the token counts as much as the prop: read it back.
  const [cssRadiusPx, setCssRadiusPx] = useState(radiusProp ?? defaultRadius);
  const radius = radiusProp ?? cssRadiusPx;
  const scrub = useRef({
    controlled: value !== undefined,
    state,
    scrollTarget,
    foldAt,
    physics,
    radius,
    waist,
  });
  useLayoutEffect(() => {
    scrub.current = {
      controlled: value !== undefined,
      state,
      scrollTarget,
      foldAt,
      physics,
      radius,
      waist,
    };
  });
  const strainVar = `${prefix}-strain`;
  const kickStrain = useVelocityStrain({
    target: rootRef,
    valueRef: progressRef,
    property: strainVar,
    ...STRAIN,
  });
  const paint = useCallback(() => {
    const root = rootRef.current;
    if (!root || !cutRef.current) return;
    // Its layout height, as the progress just written leaves it: no scale or zoom above is in it.
    // Not laid out, it has no height to fit in: the size observer cuts it as soon as it has one.
    const height = Number.parseFloat(getComputedStyle(root).height) || Infinity;
    // The waist closes over the whole fold, in step with the height; switched off, by the same road.
    const open = scrub.current.waist * (1 - progressRef.current);
    const cut = waistCut(scrub.current.radius, height, open);
    paintWaist(cutRef.current, cut);
    root.style.setProperty(`${prefix}-radius-right`, `${String(cut.rightRadiusPx)}px`);
    // Parts beside the plate (a divider) end exactly at the tip.
    root.style.setProperty(`${prefix}-notch`, `${String(cut.depthPx)}px`);
  }, [prefix]);
  const writeProgress = useCallback(
    (next: number) => {
      const { scrollTarget: target, foldAt: range, physics: strainOn } = scrub.current;
      progressRef.current = next;
      rootRef.current?.style.setProperty(`${prefix}-progress`, String(next));
      paint();
      target?.current?.style.setProperty(
        `${prefix}-fold-gap`,
        `${String(next * range)}px`,
      );
      if (strainOn) kickStrain();
      else rootRef.current?.style.setProperty(strainVar, "0");
    },
    [kickStrain, paint, prefix, strainVar],
  );
  const follow = useStableCallback((next: number) => {
    writeProgress(next);
    const band = foldBand(scrub.current.state, next);
    if (band !== scrub.current.state) setState(band);
  });
  const onProgress = useCallback(
    (next: number) => {
      scrolledRef.current = next;
      if (!scrub.current.controlled) follow(next);
    },
    [follow],
  );
  useScrollProgress({
    scrollTarget,
    rangePx: foldAt,
    initial: toProgress(initial),
    onProgress,
  });
  useLayoutEffect(() => {
    if (value !== undefined) writeProgress(toProgress(value));
    else if (heldRef.current) follow(scrolledRef.current);
    else writeProgress(progressRef.current);
    heldRef.current = value !== undefined;
  }, [value, writeProgress, follow, radius, waist]);
  useEffect(() => {
    if (!physics) rootRef.current?.style.setProperty(strainVar, "0");
  }, [physics, strainVar]);
  // A height changed by anything else (one line for two, a size of your own) is cut before it shows.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [paint]);
  // Every render: a customer's style can change the token at any time; equal values do not re-render.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || radiusProp !== undefined) return;
    const parsed = Number.parseFloat(
      getComputedStyle(el).getPropertyValue(`${prefix}-radius`),
    );
    if (Number.isFinite(parsed) && parsed >= 0) setCssRadiusPx(parsed);
  });

  return { rootRef, cutRef };
}

function toProgress(state: FoldBandState): number {
  return state === "folded" ? 1 : 0;
}
