/**
 * LiquidFilter: the SVG filter that bends what lies behind the glass. It frosts the backdrop a
 * little, then moves every point by the lens map: red, green and blue each by a slightly different
 * amount, so the bent edge splits into a thin rainbow as real glass does (dispersion), and lifts
 * the colour a touch. Used as `backdrop-filter: url(#id)` where the browser can, and as a plain
 * `filter` on a copy of the backdrop where it cannot.
 * Docs: https://airflib.com/docs/lib#liquid-filter
 */
import { Fragment, type Ref } from "react";

/** Keeps one colour channel of an image, opaque. */
const KEEP_CHANNEL = {
  red: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  green: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  blue: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
} as const;
/** feDisplacementMap moves by `scale × (value − 0.5)`: twice the bend reaches it at the map's ends. */
const SCALE_PER_BEND = 2;

/** Out of the flow: in a flex pane it would be an item, and add the pane's gap above its content. */
const OUT_OF_FLOW = { position: "absolute" } as const;
/** A blur gathers from this many times its own size around each point. */
const BLUR_REACH = 3;

/** How far past its edge the lens reads: the red channel bends furthest, and frost gathers around that. */
export function lensBleed({
  refraction,
  dispersion,
  blur,
}: Pick<LiquidFilterProps, "refraction" | "dispersion" | "blur">): number {
  return Math.ceil(refraction * (1 + dispersion) + blur * BLUR_REACH);
}

export interface LiquidFilterProps {
  id: string;
  /** Size of the glass, in CSS px. */
  width: number;
  height: number;
  /**
   * How far past the glass the filter reads, on every side: its edge looks out past itself, and a
   * backdrop filter has nothing to show from outside its own box.
   */
  bleed: number;
  /** Receives the lens image, so its picture can change every frame without a render. */
  lensRef: Ref<SVGFEImageElement>;
  /** The furthest the edge bends what is behind it, in px. */
  refraction: number;
  /** 0–1: how far apart the colours split at the edge. */
  dispersion: number;
  /** Frost before bending, in px. */
  blur: number;
  /** Colour lift, 1 = none. */
  saturation: number;
}

export function LiquidFilter({
  id,
  width,
  height,
  bleed,
  lensRef,
  refraction,
  dispersion,
  blur,
  saturation,
}: LiquidFilterProps) {
  const scale = refraction * SCALE_PER_BEND;
  const split = dispersion > 0;
  const channels = split
    ? ([
        ["red", scale * (1 + dispersion)],
        ["green", scale],
        ["blue", scale * (1 - dispersion)],
      ] as const)
    : [];

  return (
    <svg
      className="liquid-filter"
      style={OUT_OF_FLOW}
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
    >
      <filter
        id={id}
        x="0"
        y="0"
        width={width + bleed * 2}
        height={height + bleed * 2}
        filterUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="frost" />
        <feImage
          ref={lensRef}
          x={bleed}
          y={bleed}
          width={width}
          height={height}
          preserveAspectRatio="none"
          result="lens"
        />
        {split ? (
          <>
            {channels.map(([channel, amount]) => (
              // Primitives must be the filter's own children: a fragment, never a group.
              <Fragment key={channel}>
                <feDisplacementMap
                  in="frost"
                  in2="lens"
                  scale={amount}
                  xChannelSelector="R"
                  yChannelSelector="G"
                  result={`${channel}-moved`}
                />
                <feColorMatrix
                  in={`${channel}-moved`}
                  type="matrix"
                  values={KEEP_CHANNEL[channel]}
                  result={channel}
                />
              </Fragment>
            ))}
            <feBlend in="red" in2="green" mode="screen" result="red-green" />
            <feBlend in="red-green" in2="blue" mode="screen" result="bent" />
          </>
        ) : (
          <feDisplacementMap
            in="frost"
            in2="lens"
            scale={scale}
            xChannelSelector="R"
            yChannelSelector="G"
            result="bent"
          />
        )}
        <feColorMatrix in="bent" type="saturate" values={String(saturation)} />
      </filter>
    </svg>
  );
}
