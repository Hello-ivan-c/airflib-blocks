/**
 * liquidSource: the media the glass draws where the browser cannot let it read the page: an
 * image, a video or a canvas, where its picture lies on the page (as `object-fit` lays it out), what
 * cuts it (ancestors that clip, rounded corners and all), and drawing it into a picture of the page
 * (lib/liquid-picture) or onto the graphics card (lib/liquid-gpu).
 * Docs: https://airflib.com/docs/lib#liquid-source
 */
import { cornerPx } from "./liquid-measure";

/** What a glass can copy: anything a canvas can draw. */
export type MirrorSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;

export function isMirrorSource(element: Element | null): element is MirrorSource {
  return (
    element instanceof HTMLImageElement ||
    element instanceof HTMLVideoElement ||
    element instanceof HTMLCanvasElement
  );
}

/** Where the source's picture is drawn on the page: its top-left corner, and page px per source px. */
export interface SourceFit {
  left: number;
  top: number;
  scaleX: number;
  scaleY: number;
}

export function intrinsicSize(
  source: MirrorSource,
): { width: number; height: number } | undefined {
  const [width, height] =
    source instanceof HTMLImageElement
      ? [source.naturalWidth, source.naturalHeight]
      : source instanceof HTMLVideoElement
        ? [source.videoWidth, source.videoHeight]
        : [source.width, source.height];
  return width > 0 && height > 0 ? { width, height } : undefined;
}

/** Where the source's picture is drawn on the page, as `object-fit` lays it out. */
export function contentBox(
  source: MirrorSource,
  rect: DOMRectReadOnly,
  size: { width: number; height: number },
): SourceFit {
  const fit = getComputedStyle(source).objectFit;
  if (fit !== "cover" && fit !== "contain") {
    return {
      left: rect.left,
      top: rect.top,
      scaleX: rect.width / size.width,
      scaleY: rect.height / size.height,
    };
  }
  const pick = fit === "cover" ? Math.max : Math.min;
  const uniform = pick(rect.width / size.width, rect.height / size.height);
  return {
    left: rect.left + (rect.width - size.width * uniform) / 2,
    top: rect.top + (rect.height - size.height * uniform) / 2,
    scaleX: uniform,
    scaleY: uniform,
  };
}

/**
 * The boxes that cut what a media element shows: every ancestor up to `root` that clips its
 * overflow, with its corner radius, so a picture drawn straight from the page keeps their shape.
 */
export function clipsOf(
  media: Element,
  root: HTMLElement,
): { rect: DOMRect; radius: number }[] {
  const clips: { rect: DOMRect; radius: number }[] = [];
  for (let node = media.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.overflowX !== "visible" || style.overflowY !== "visible") {
      const rect = node.getBoundingClientRect();
      const radius = cornerPx(style.borderTopLeftRadius, rect.width, rect.height);
      clips.push({ rect, radius });
    }
    if (node === root) break;
  }
  return clips;
}

/** Every image, video and canvas in the zone, drawn where it shows, as `object-fit` lays it out. */
export function drawMedia(
  context: CanvasRenderingContext2D,
  root: HTMLElement,
  glass: HTMLElement,
  zone: DOMRect,
): void {
  for (const media of root.querySelectorAll("img, video, canvas")) {
    if (glass.contains(media) || !isMirrorSource(media)) continue;
    const size = intrinsicSize(media);
    const rect = media.getBoundingClientRect();
    const shows =
      rect.right > zone.left &&
      rect.left < zone.right &&
      rect.bottom > zone.top &&
      rect.top < zone.bottom;
    if (!size || !shows) continue;
    const fit = contentBox(media, rect, size);
    context.save();
    context.beginPath();
    context.rect(rect.left - zone.left, rect.top - zone.top, rect.width, rect.height);
    context.clip();
    // Cut as the page cuts it: by every ancestor that clips, rounded corners and all.
    for (const clip of clipsOf(media, root)) {
      context.beginPath();
      context.roundRect(
        clip.rect.left - zone.left,
        clip.rect.top - zone.top,
        clip.rect.width,
        clip.rect.height,
        clip.radius,
      );
      context.clip();
    }
    try {
      context.drawImage(
        media,
        fit.left - zone.left,
        fit.top - zone.top,
        size.width * fit.scaleX,
        size.height * fit.scaleY,
      );
    } catch {
      // A media element that cannot be drawn yet is left out of this picture.
    }
    context.restore();
  }
}
