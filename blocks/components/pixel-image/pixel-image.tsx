/**
 * Pixel image: an image developed out of a field of dots as it comes. An empty plate until it is
 * given a progress or an image; then small dots appear across it, the page's ink until the
 * picture's colours are known, a blur of it at first and finer as the progress climbs, and swell
 * into the sharp picture, with the percent in the corner. Press it while it loads, and a wave
 * swells the dots from that point.
 * Docs: https://airflib.com/components/pixel-image
 */
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { CSSVariables } from "../../lib/css-variables";
import { runMosaic } from "../../lib/mosaic-run";
import { follow } from "../../lib/mosaic-stages";
import { useMergedRef } from "../../lib/use-merged-ref";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useSound } from "../../lib/use-sound";
import type { PixelImageProps } from "./pixel-image.types";
import "./pixel-image.css";

// ── Constants ─────────────────────────────

const PREFIX = "pixel-image";
const CELL_DEFAULT_PX = 10;
const PERCENT = 100;
const MS = 1000;
/**
 * Taken back to an empty plate, the image is kept this long, in ms, so it fades rather than
 * vanishes: a little longer than the fade itself (`--pixel-image-leave`).
 */
const IMAGE_KEPT_MS = 1000;

// ── Component ─────────────────────────────

export function PixelImage({
  src,
  progress,
  progressLabel = "Loading image",
  alt = "",
  placeholder,
  width,
  height,
  srcSet,
  sizes,
  crossOrigin,
  loading = "lazy",
  cell = CELL_DEFAULT_PX,
  direction = "down-right",
  instant = false,
  radius,
  sound = true,
  className,
  style,
  children,
  ref,
  ...rest
}: PixelImageProps) {
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRef(own, ref);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const still = useReducedMotion();
  // Nothing is built until there is something to build: an image, or a promise of one.
  const started = src !== undefined || progress !== undefined;
  const hasSource = src !== undefined;
  // Your sound here: each `useSound` plays what lib/use-sound's `YOUR_SOUND` does.
  const playWave = useSound("wave-out");

  // The mosaic reads these each frame, so a new setting or progress never starts the picture over.
  // Written in the commit itself: a frame never draws from settings older than the `data-state`
  // React has just written.
  const settings = useRef({
    cell,
    direction,
    still,
    started,
    hasSource,
    progress,
    instant,
  });
  const tapped = useRef<() => void>(() => undefined);
  const wake = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    settings.current = { cell, direction, still, started, hasSource, progress, instant };
    tapped.current = sound ? playWave : () => undefined;
    wake.current();
  });

  // The image last shown, kept while the plate fades back over it (React's "store what changed" pattern).
  const [kept, setKept] = useState(src);
  if (src !== undefined && src !== kept) setKept(src);
  useEffect(() => {
    if (src !== undefined || kept === undefined) return undefined;
    const timer = window.setTimeout(() => {
      setKept(undefined);
    }, IMAGE_KEPT_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [src, kept]);

  useEffect(() => {
    const root = own.current;
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!root || !canvas || !image) return undefined;
    // From here the mosaic writes the root's `data-state` itself, frame by frame.
    return runMosaic({
      root,
      canvas,
      image,
      placeholder,
      crossOrigin,
      prefix: PREFIX,
      settings,
      wake,
      tapped,
    });
    // A new preview starts over; a new `src` arrives through the image's own load (runMosaic), and
    // the settings are read each frame.
  }, [placeholder, crossOrigin]);

  const rootStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { "--pixel-image-radius": `${String(radius)}px` }),
    ...(width === undefined || height === undefined
      ? {}
      : { "--pixel-image-ratio": `${String(width)} / ${String(height)}` }),
  };

  return (
    <div
      {...rest}
      ref={merged}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={rootStyle}
      data-state={started ? "loading" : "idle"}
    >
      <img
        ref={imageRef}
        className={`${PREFIX}__image`}
        src={src ?? kept}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        crossOrigin={crossOrigin}
        loading={loading}
        decoding="async"
        draggable={false}
      />
      <canvas ref={canvasRef} className={`${PREFIX}__canvas`} aria-hidden="true" />
      {children}
      {progress === undefined ? null : (
        <ProgressBadge progress={progress} label={progressLabel} still={still} />
      )}
    </div>
  );
}

// ── Internals ─────────────────────────────

/**
 * The percent in the corner: a progress bar for screen readers, always the progress it was told.
 * The number shown starts there too, then counts smoothly to each new progress, never jumping.
 */
function ProgressBadge({
  progress,
  label,
  still,
}: {
  progress: number;
  label: string;
  still: boolean;
}) {
  const told = Math.min(1, Math.max(0, progress));
  const counted = useRef(told);
  // The last frame counted, kept across new progress, so a count told often still keeps its pace.
  const last = useRef<number | undefined>(undefined);
  const [shown, setShown] = useState(() => Math.round(told * PERCENT));

  useEffect(() => {
    let frame = 0;
    const count = (now: number) => {
      const passed = last.current === undefined ? 0 : (now - last.current) / MS;
      counted.current = follow(counted.current, told, passed, still);
      const percent = Math.round(counted.current * PERCENT);
      setShown(percent);
      // Once the number shown is the one told, the rest of the way cannot be seen: it is there.
      if (percent === Math.round(told * PERCENT)) {
        counted.current = told;
        last.current = undefined;
        return;
      }
      last.current = now;
      frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [told, still]);

  return (
    <span
      className={`${PREFIX}__progress`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={PERCENT}
      aria-valuenow={Math.round(told * PERCENT)}
    >
      {shown}%
    </span>
  );
}
