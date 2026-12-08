/**
 * useLiquidGlass: keeps a sheet of glass on its panes. Each frame the sheet is on screen it
 * reads where its panes are; when anything moved it hands the page the new outline (a clip path
 * from a coarse sample of the shape, lib/liquid-outline) and the graphics card the panes
 * (lib/liquid-gpu), which draws the edge, the lens, the rim, the tint and, where the browser cannot
 * bend the page, the bent picture of it (lib/liquid-page). Where the browser can bend the page
 * itself (Chromium), the lens for its filter is drawn too (lib/liquid-field, lib/liquid-lens).
 * Panes filled with pictures hand them over in one atlas (lib/liquid-images); where they cannot be
 * drawn, the sheet's `data-images` says `plain` and each shows as its pane's background.
 * Docs: https://airflib.com/docs/lib#use-liquid-glass
 */
"use client";

import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";

import { bendDepth, glassMaps } from "./liquid-field";
import { lensBleed } from "./liquid-filter";
import { createGlassPainter, type GlassPainter } from "./liquid-gpu";
import { parseColor } from "./css-color";
import type { LiquidGlassOptions, LiquidGlassParts } from "./liquid-glass-options";
import { createImageAtlas, type ImageAtlas, paneImage } from "./liquid-images";
import { createLensFeed } from "./liquid-lens";
import { fadeBends } from "./liquid-live";
import { mapScale, paneIn } from "./liquid-measure";
import { createWobble, trackPresses } from "./liquid-motion";
import { sheetClip } from "./liquid-outline";
import { type Behind, createPageSource } from "./liquid-page";
import { type GlassTier, glassTier } from "./liquid-tier";
import { useEased } from "./use-eased";
import { useReducedMotion } from "./use-reduced-motion";

/** Spacing of the outline's grid, in CSS px: its crossings are interpolated, so the curve stays smooth. */
const OUTLINE_STEP = 3;
/** The page is asked what lies under the panes every this many frames: often enough to follow it. */
const LOOK_EVERY = 6;
/** How long the light takes to turn over as glass becomes frosted, or back, in ms. */
const RECESS_MS = 300;
/** Canvas px per CSS px, at most: a phone's screen. */
const MAX_DENSITY = 2;
const subscribeNever = () => () => undefined;

export function useLiquidGlass(
  sheetRef: RefObject<HTMLElement | null>,
  panesOf: () => readonly HTMLElement[],
  options: LiquidGlassOptions,
  { prefix, surfaceRef, lensRef, paintRef }: LiquidGlassParts,
) {
  // The tier stays put whatever the material, so one material turns into another with no jump.
  const tier: GlassTier = useSyncExternalStore(subscribeNever, glassTier, () => "frost");
  // Frosted glass is a dip in the page; Glass stands proud of it.
  const recess = useEased(options.material === "frosted" ? 1 : 0, RECESS_MS);
  // Solid is the page's fill: the canvas then draws only the panes' pictures over it.
  const solid = useEased(options.material === "solid" ? 1 : 0, RECESS_MS);
  const still = useReducedMotion();
  // The loop reads the newest props without restarting.
  const latest = useRef({ options, panesOf, tier, recess, solid, still });
  useLayoutEffect(() => {
    latest.current = { options, panesOf, tier, recess, solid, still };
  });

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    let frame = 0;
    let visible = false;
    let shaped = "";
    let painted = "";
    let painter: GlassPainter | undefined;
    let count = 0;
    let last = performance.now();
    let behind: Behind = { medium: undefined, bends: [] };
    let page: ReturnType<typeof createPageSource> | undefined;
    let bends: number[] = [];
    // The picture last drawn: a new one draws again though nothing else changed.
    let drawnSource: object | undefined;
    // A picture arriving draws again, though nothing else changed.
    let drawnImages: ImageAtlas | undefined;
    let pictures = "";
    const atlas = createImageAtlas(() => {
      painted = "";
    });
    const wobble = createWobble();
    const lens = createLensFeed(surfaceRef, lensRef);
    // The pane under a finger or a held button swells (lib/liquid-motion).
    const presses = trackPresses(sheet, () => latest.current.panesOf());

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = now - last;
      last = now;
      if (!visible) return;
      const {
        options: current,
        panesOf: panes,
        tier: level,
        recess,
        solid,
        still,
      } = latest.current;
      const box = sheet.getBoundingClientRect();
      // Everything is drawn in the sheet's own CSS px; a scaled ancestor only changes how many
      // screen px each one takes.
      const width = sheet.offsetWidth;
      const height = sheet.offsetHeight;
      if (width === 0 || height === 0 || box.width === 0) return;
      const zoom = box.width / width;
      const elements = panes();
      // Panes are drawn where they are; only their glass gives, stretching and settling.
      const shapes = wobble.step(
        elements.map((pane) => paneIn(pane, box, zoom)),
        elements,
        now,
        still ? 0 : current.elasticity,
        presses.pressed,
      ).panes;
      const sources = elements.map(paneImage);
      // Every pane filled with a picture covers the page under it: nothing of the page is bent,
      // so neither the lens nor a picture of the page is made (each a frame behind as panes move).
      const covered = sources.length > 0 && sources.every(Boolean);

      const shapeKey = JSON.stringify([
        shapes,
        width,
        height,
        current.merge,
        current.depth,
        level,
        covered,
        level === "lens" ? lensBleed(current) : 0,
      ]);
      if (shapeKey !== shaped) {
        shaped = shapeKey;
        if (covered) {
          lens.stop();
          surfaceRef.current?.removeAttribute("data-ready");
        } else if (level === "lens") {
          // Chromium bends the page itself: its filter needs the lens as a picture.
          const scale = mapScale(width, height);
          const depth = bendDepth(shapes, current.depth);
          lens.show(
            glassMaps(shapes, { width, height, scale, merge: current.merge, depth }),
            lensBleed(current),
          );
        } else {
          const clip = sheetClip(shapes, {
            width,
            height,
            merge: current.merge,
            step: OUTLINE_STEP,
          });
          lens.stop();
          surfaceRef.current?.style.setProperty("clip-path", clip);
          surfaceRef.current?.setAttribute("data-ready", "");
        }
      }

      if (level === "lens" && !covered) lens.sync();
      // Elsewhere glass bends a picture of the page, live frost over what lives on its own.
      if (level !== "lens" && current.material === "glass" && !covered) {
        page ??= createPageSource(sheet);
        behind = page.look(elements, count++ % LOOK_EVERY === 0);
      } else {
        // Nothing bends a picture now: the page is no longer watched for one.
        page?.stop();
        page = undefined;
        behind = { medium: undefined, bends: [] };
      }
      bends = fadeBends(bends, behind.bends, elements.length, elapsed);

      const canvas = paintRef.current;
      if (!canvas) return;
      painter ??= createGlassPainter(canvas);
      const images = sources.some(Boolean) ? atlas.atlasFor(sources) : undefined;
      if (!painter || images === "failed") {
        showPictures(sources.some(Boolean) ? "plain" : undefined);
        return;
      }
      const look = getComputedStyle(sheet);
      const tint = look.getPropertyValue(`--${prefix}-tint`);
      const rim = look.getPropertyValue(`--${prefix}-rim`);
      const outline = look.getPropertyValue(`--${prefix}-outline`);
      const medium = behind.medium;
      const paintKey = JSON.stringify([
        shapeKey,
        bends,
        box.x,
        box.y,
        medium?.rect,
        tint,
        rim,
        outline,
        recess,
        current,
      ]);
      if (
        paintKey === painted &&
        medium?.source === drawnSource &&
        images === drawnImages
      ) {
        return;
      }
      painted = paintKey;
      drawnSource = medium?.source;
      drawnImages = images;
      const drawn = painter.draw({
        panes: shapes,
        bends,
        medium,
        glassRect: box,
        zoom,
        width,
        height,
        density: Math.min(window.devicePixelRatio || 1, MAX_DENSITY) * zoom,
        ...current,
        depth: bendDepth(shapes, current.depth),
        tint: parseColor(tint),
        outline: parseColor(outline),
        rim: Number.parseFloat(rim) || 0,
        recess,
        solid,
        images,
      });
      showPictures(sources.some(Boolean) ? (drawn ? "drawn" : "plain") : undefined);
    };

    /** Tells the stylesheet whether the panes' pictures are drawn as glass or shown plainly. */
    function showPictures(state: "drawn" | "plain" | undefined) {
      const next = state ?? "";
      if (next === pictures || !sheet) return;
      pictures = next;
      if (state) sheet.setAttribute("data-images", state);
      else sheet.removeAttribute("data-images");
    }

    // Off screen it rests; where the observer is missing (an old browser, a test), it never rests.
    const seen =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => {
            visible = entry?.isIntersecting ?? false;
          })
        : undefined;
    if (seen) seen.observe(sheet);
    else visible = true;
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      seen?.disconnect();
      presses.stop();
      page?.stop();
      painter?.dispose();
      atlas.dispose();
    };
  }, [prefix, sheetRef, surfaceRef, lensRef, paintRef]);

  return { tier };
}
