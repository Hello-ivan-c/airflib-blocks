/**
 * Image blend: pictures that flow together like liquid. Bring two close and a neck grows between
 * them; pushed together, the pictures squeeze and flow into each other like paint, and part whole.
 * Put the images in a blend group and move them as you like; the blend follows.
 * Docs: https://airflib.com/components/image-blend
 */
"use client";

import {
  type ComponentPropsWithRef,
  createContext,
  type RefObject,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from "react";

import type { BlockStyle, CSSVariables } from "../../lib/css-variables";
import { setPaneImage } from "../../lib/liquid-images";
import type { LiquidGlassOptions } from "../../lib/liquid-glass-options";
import { depthShare, gravityPx } from "../../lib/liquid-scale";
import { useLiquidGlass } from "../../lib/use-liquid-glass";
import { useMergedRef } from "../../lib/use-merged-ref";
import "./image-blend.css";

// ── Constants ─────────────────────────────

const PREFIX = "image-blend";
/** How close two images come before they flow together: a fifth of Liquid material's widest reach, about 10px. */
const GRAVITY = 20;
/** How far the pictures reach into each other where they meet, in px: the seam's tongues and current scale from it. */
const BLEND_PX = 40;
/**
 * The edge's depth, for the rim of light only. A picture is never bent at its edge: where two meet
 * their edges vanish, and a bend there would let go with a jolt, so the only give is inside the seam.
 */
const EDGE_DEPTH = 50;

/** A group's images register here, so its one sheet knows where each of them is. */
const GroupContext = createContext<((image: HTMLElement) => () => void) | null>(null);

// ── Types ─────────────────────────────────

export interface ImageBlendProps extends ComponentPropsWithRef<"div"> {
  /** Inline style: place an image with it (position, size, translate). @default undefined */
  style?: BlockStyle;
  /**
   * The sheet the images lie on, drawing one under every Image blend inside it: brought close,
   * they flow together. An image outside any group is a sheet of its own. @default false
   */
  group?: boolean;
  /** An image's picture, cropped to cover it as `object-fit: cover` does. One from another site must allow CORS. @default undefined */
  src?: string;
  /** What an image's picture shows, for screen readers; left empty it only decorates. @default "" */
  alt?: string;
  /** An image's corner radius in px; unset, it takes --image-blend-radius. @default 28 */
  radius?: number;
}

// ── Component ─────────────────────────────

export function ImageBlend({
  group = false,
  src,
  alt = "",
  radius,
  className,
  style,
  children,
  ref,
  ...rest
}: ImageBlendProps) {
  const register = useContext(GroupContext);
  const own = useRef<HTMLDivElement>(null);
  const merged = useMergedRef(own, ref);
  const images = useRef(new Set<HTMLElement>());
  const imagesOf = useCallback(
    () => (group ? [...images.current] : own.current ? [own.current] : []),
    [group],
  );
  const addImage = useCallback((image: HTMLElement) => {
    images.current.add(image);
    return () => {
      images.current.delete(image);
    };
  }, []);
  const inGroup = register !== null && !group;
  useLayoutEffect(() => {
    const image = own.current;
    return inGroup && image ? register(image) : undefined;
  }, [inGroup, register]);
  // A group is no image, so it has no picture of its own.
  const picture = group ? undefined : src;
  useLayoutEffect(() => {
    const image = own.current;
    return image && picture ? setPaneImage(image, picture) : undefined;
  }, [picture]);

  const ownStyle: CSSVariables = {
    ...style,
    ...(radius === undefined ? {} : { [`--${PREFIX}-radius`]: `${String(radius)}px` }),
    // Shown plainly only where the graphics card cannot draw it (the stylesheet's data-images).
    ...(picture ? { [`--${PREFIX}-image`]: `url(${JSON.stringify(picture)})` } : {}),
  };
  const label =
    picture === undefined
      ? {}
      : alt === ""
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": alt };

  // An image of a group is only a box: the group's sheet draws its picture.
  if (inGroup) {
    return (
      <div
        {...label}
        {...rest}
        ref={merged}
        className={className ? `${PREFIX}__image ${className}` : `${PREFIX}__image`}
        style={ownStyle}
        data-image=""
      >
        {children}
      </div>
    );
  }

  return (
    <div
      {...label}
      {...rest}
      ref={merged}
      className={className ? `${PREFIX} ${className}` : PREFIX}
      style={ownStyle}
      data-kind={group ? "group" : "image"}
    >
      <Sheet sheetRef={own} imagesOf={imagesOf} merge={group ? gravityPx(GRAVITY) : 0} />
      {group ? <GroupContext value={addImage}>{children}</GroupContext> : children}
    </div>
  );
}

// ── Internals ─────────────────────────────

/** The canvas under the content: every picture, the necks between them and the rim of light. */
function Sheet({
  sheetRef,
  imagesOf,
  merge,
}: {
  sheetRef: RefObject<HTMLDivElement | null>;
  imagesOf: () => readonly HTMLElement[];
  merge: number;
}) {
  const options: LiquidGlassOptions = {
    merge,
    material: "glass",
    refraction: 0,
    dispersion: 0,
    depth: depthShare(EDGE_DEPTH),
    // The pictures cover it whole: nothing behind is frosted or lifted.
    blur: 0,
    saturation: 1,
    // A picture keeps its shape: it never stretches, squashes or swells, so it sits exactly as laid out.
    elasticity: 0,
    blend: BLEND_PX,
  };
  // No surface and no lens: the pictures cover the page, so it is never bent (lib/use-liquid-glass).
  const surfaceRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<SVGFEImageElement>(null);
  const paintRef = useRef<HTMLCanvasElement>(null);
  useLiquidGlass(sheetRef, imagesOf, options, {
    prefix: PREFIX,
    surfaceRef,
    lensRef,
    paintRef,
  });
  return <canvas ref={paintRef} className={`${PREFIX}__paint`} aria-hidden="true" />;
}
