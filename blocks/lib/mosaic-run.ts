/**
 * runMosaic: one picture's life as a mosaic on a block's canvas. It takes the preview and the image
 * as they arrive, works their colours out for the box (lib/mosaic-picture), keeps the stages' time
 * (lib/mosaic-stages), reads presses as waves (lib/mosaic-press) and draws a frame (lib/mosaic-gl)
 * only while something moves. It writes the block's `data-state` (`idle`, `loading`, `showing`,
 * `rest`) for its stylesheet, and reads the block's `--<prefix>-shimmer` for how strongly the ink
 * shows before any colour is known. Where the mosaic cannot be drawn, or `instant` skips it for
 * an image that is already there, the image fades in plainly (`data-plain`). Pixel image runs it.
 * Docs: https://airflib.com/docs/lib#mosaic-run
 */
import { parseColor } from "./css-color";
import { createMosaicPainter, type MosaicPainter } from "./mosaic-gl";
import {
  drawCells,
  drawMosaic,
  type Extent,
  type MosaicLayout,
  mosaicLayout,
  tileColoursOf,
} from "./mosaic-picture";
import { pressWaves } from "./mosaic-press";
import { createMosaicStages } from "./mosaic-stages";
import { type MosaicDirection, travelOf } from "./mosaic-travel";
import type { Rgba01, ScanWave } from "./scan-gl";
import { MAX_WAVES } from "./scan-shader";
import { screenScale } from "./screen-scale";

/** How fast a tap's wave spreads, in px a second, how broad its front is, in px, and its life, s. */
const SPEED = 420;
const BAND = 150;
const LIFE_S = 1.1;
const TAP = { strength: 1, band: 1, life: 1 } as const;
/** The range of a wave's own unevenness. */
const SEED_RANGE = 10;
/** Canvas px per CSS px, at most: a phone's screen. */
const MAX_DENSITY = 2;
/** The dots are never closer than this, in px: closer, they are no longer dots. */
const CELL_LEAST_PX = 2;
/** The colours are worked out from samples this many to a dot, across. */
const SAMPLES_ACROSS = 2;
/** Colour channels arrive as 0–255; the shader takes 0–1. */
const BYTE = 255;
const MS = 1000;
/** When a press still held is let go, as the shader is told: far ahead on the clock, in s. */
const NOT_YET_S = 1e6;

export interface MosaicRun {
  root: HTMLDivElement;
  canvas: HTMLCanvasElement;
  image: HTMLImageElement;
  placeholder: string | undefined;
  crossOrigin: "anonymous" | "use-credentials" | undefined;
  /** The block's class, whose `--<prefix>-shimmer` token the ink's opacity is read from. */
  prefix: string;
  settings: {
    readonly current: {
      cell: number;
      direction: MosaicDirection;
      still: boolean;
      started: boolean;
      hasSource: boolean;
      progress: number | undefined;
      /** An image that loads while no dots are on screen is shown at once, undeveloped. */
      instant: boolean;
    };
  };
  wake: { current: () => void };
  /** Called on each tap the loading mosaic takes as a wave: the block's moment for a sound. */
  tapped?: { readonly current: () => void };
}

/** A press held on the block: where it is, in canvas px, and when it went down and was let go, s. */
interface HeldSource {
  x: number;
  y: number;
  start: number;
  end?: number;
}

/** No press held: a source that stops before it starts. */
const NO_SOURCE = [0, 0, 1, 0] as const;

/** A picture once it can be drawn, its own size, and the box and cell its colours were last worked out for. */
interface Known {
  picture: HTMLImageElement;
  size: Extent;
  drawnFor: string;
}

/**
 * Runs the mosaic on the block until what it returns is called, which lets go of everything: the
 * frame, the listeners, the observers and what it holds on the graphics card.
 */
export function runMosaic({
  root,
  canvas,
  image,
  placeholder,
  crossOrigin,
  prefix,
  settings,
  wake,
  tapped,
}: MosaicRun): () => void {
  setState(root, settings.current.started ? "loading" : "idle");
  const painter = createMosaicPainter(canvas);
  if (!painter) return showPlainly(root, image, settings, wake);

  const stages = createMosaicStages();
  const waves: ScanWave[] = [];
  const begin = performance.now();
  let frame = 0;
  let visible = true;
  // Whether dots are on screen now: a frame of them was drawn, and the picture has not formed.
  let dotted = false;
  let gone = false;
  let stopPlain: (() => void) | undefined;
  let preview: Known | undefined;
  let full: Known | undefined;
  let taken = false;
  let layout: MosaicLayout | undefined;
  let layoutFor = "";
  let lastTime: number | undefined;
  let source: HeldSource | undefined;
  const clock = () => (performance.now() - begin) / MS;
  const ratio = () => Math.min(window.devicePixelRatio || 1, MAX_DENSITY);

  /** The mosaic cannot go on (the context taken away, a picture the page may not read, an image that failed). */
  const plain = () => {
    if (gone) return;
    gone = true;
    cancelAnimationFrame(frame);
    stopPlain = showPlainly(root, image, settings, wake);
  };
  const startOver = () => {
    waves.length = 0;
    source = undefined;
    dotted = false;
    delete root.dataset.plain;
    stages.startOver();
  };
  const rest = () => {
    dotted = false;
    setState(root, "rest");
  };
  /** `instant`: nobody has watched this image come, so there is no wait to fill. A generation's is always watched. */
  const unwatched = () =>
    settings.current.instant && settings.current.progress === undefined && !dotted;
  const showAtOnce = () => {
    startOver();
    stages.skip();
    root.dataset.plain = "";
    rest();
  };
  /** The image taken away: what was built of it goes, and a preview's colours are handed over anew. */
  const forget = () => {
    startOver();
    full = undefined;
    taken = true;
    if (preview) preview.drawnFor = "";
  };

  const draw = (now: number) => {
    frame = 0;
    if (!visible || gone) return;
    const { started, hasSource, still: calm } = settings.current;
    // An empty plate until there is something to build; taken back to it, it starts over.
    if (!started) {
      forget();
      setState(root, "idle");
      return;
    }
    // The image taken away while the progress goes on, as a new generation begins: the same.
    if (!hasSource && full) forget();
    // Given back an image the element already holds: it will not load again, so take it now.
    if (taken && hasSource) {
      taken = false;
      if (image.complete && image.naturalWidth > 0) loaded();
    }
    const time = (now - begin) / MS;
    // Formed, the picture needs nothing: a resize at rest works no colours out.
    if (stages.formed(time, calm)) {
      rest();
      return;
    }
    const passed = lastTime === undefined ? 0 : Math.max(0, time - lastTime);
    lastTime = time;
    const scale = ratio();
    const box = {
      width: Math.max(1, Math.round(root.clientWidth * scale)),
      height: Math.max(1, Math.round(root.clientHeight * scale)),
    };
    const cell = Math.max(CELL_LEAST_PX, settings.current.cell) * scale;
    const key = `${String(box.width)}×${String(box.height)}@${String(cell)}`;
    if (key !== layoutFor) {
      layoutFor = key;
      layout = mosaicLayout(box, cell);
    }
    const fresh = layout
      ? readyFor(painter, box, cell, layout, key, preview, full)
      : false;
    if (!layout || fresh === false) {
      plain();
      return;
    }

    const { state, ...stage } = stages.advance({
      time,
      passed,
      calm,
      told: settings.current.progress,
      whole: full !== undefined,
      fresh: fresh === "new",
    });
    if (state === "rest") {
      rest();
      return;
    }
    // Once the picture forms, a held press stops making waves; what it sent dies away.
    if (state === "showing" && source && source.end === undefined) source.end = time;
    const drawn = painter.draw({
      ...stage,
      width: box.width,
      height: box.height,
      density: scale,
      layout,
      travel: travelOf(settings.current.direction),
      time,
      waves,
      source: source
        ? [source.x, source.y, source.start, source.end ?? NOT_YET_S]
        : NO_SOURCE,
      speed: SPEED * scale,
      band: BAND * scale,
      life: LIFE_S,
      ink: inked(getComputedStyle(root), prefix),
      motion: calm ? 0 : 1,
    });
    if (!drawn) {
      plain();
      return;
    }
    // Set in the frame the canvas is drawn in, so the image hides behind a picture of itself.
    setState(root, state);
    dotted = true;
    frame = requestAnimationFrame(draw);
  };
  wake.current = () => {
    if (frame === 0 && !gone) frame = requestAnimationFrame(draw);
  };

  const arrive = (picture: HTMLImageElement, keep: (known: Known) => void) => {
    picture
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (gone || picture.naturalWidth === 0) return;
        keep({
          picture,
          size: { width: picture.naturalWidth, height: picture.naturalHeight },
          drawnFor: "",
        });
        wake.current();
      })
      .catch(() => undefined);
  };
  if (placeholder !== undefined) {
    const small = new Image();
    if (crossOrigin !== undefined) small.crossOrigin = crossOrigin;
    small.src = placeholder;
    arrive(small, (known) => {
      preview = known;
    });
  }
  // The image's own load: the first `src`, or the next pass of it, which blends over the last; a
  // new one after the picture has formed is developed again.
  const loaded = () => {
    if (gone || !settings.current.hasSource) return;
    if (unwatched()) {
      showAtOnce();
      return;
    }
    // Hidden in the very task it loaded in, before the browser can paint it: no frame of a new
    // picture shows ahead of its dots.
    if (stages.forming()) {
      startOver();
      setState(root, "loading");
    }
    arrive(image, (known) => {
      // Taken away while it was still decoding: there is no picture to take.
      if (settings.current.hasSource) full = known;
    });
  };
  if (image.complete && image.naturalWidth > 0) loaded();
  image.addEventListener("load", loaded);
  image.addEventListener("error", plain);

  // A press makes waves while it loads, a stream of them while held: something to play with while
  // waiting. Not on the empty plate, not once the picture forms, and not with reduced motion.
  const toCanvas = (clientX: number, clientY: number) => {
    const rect = root.getBoundingClientRect();
    const scale = ratio() / screenScale(root);
    return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
  };
  const stopPress = pressWaves(root, {
    allowed: () => root.dataset.state === "loading" && !settings.current.still,
    tap: (clientX, clientY) => {
      waves.push({
        ...toCanvas(clientX, clientY),
        start: clock(),
        seed: Math.random() * SEED_RANGE,
        ...TAP,
      });
      if (waves.length > MAX_WAVES) waves.shift();
      tapped?.current();
      wake.current();
    },
    hold: (clientX, clientY) => {
      const at = toCanvas(clientX, clientY);
      if (source && source.end === undefined) Object.assign(source, at);
      else source = { ...at, start: clock() };
      wake.current();
    },
    release: () => {
      if (source && source.end === undefined) source.end = clock();
    },
  });
  const resize = new ResizeObserver(() => {
    wake.current();
  });
  resize.observe(root);
  const seen =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          visible = entry?.isIntersecting ?? true;
          if (visible) wake.current();
        })
      : undefined;
  // Not a frame until it is known to be on screen: an image that loads below the fold was not watched.
  if (seen) visible = false;
  seen?.observe(root);
  wake.current();

  return () => {
    gone = true;
    cancelAnimationFrame(frame);
    image.removeEventListener("load", loaded);
    image.removeEventListener("error", plain);
    stopPress();
    resize.disconnect();
    seen?.disconnect();
    painter.dispose();
    stopPlain?.();
    wake.current = () => undefined;
  };
}

/**
 * Works out the colours, at every level of detail, of what has arrived for the box and cell of
 * this frame, if they changed since: the newest picture's (the image's, or the preview's until the
 * image is in), and the image itself sharp. "new" if a picture was handed over, true if nothing
 * changed, false if the browser will not let the page read a picture.
 */
function readyFor(
  painter: MosaicPainter,
  box: Extent,
  cell: number,
  layout: MosaicLayout,
  key: string,
  preview: Known | undefined,
  full: Known | undefined,
): boolean | "new" {
  const sample = cell / SAMPLES_ACROSS;
  if (full) {
    if (full.drawnFor === key) return true;
    full.drawnFor = key;
    const drawn = drawMosaic(full.picture, full.size, box, sample);
    const colours = tileColoursOf(drawn.cells, sample, box, layout);
    if (!colours) return false;
    painter.setColours(colours, layout);
    painter.setSharp(drawn.sharp);
    return "new";
  }
  if (!preview || preview.drawnFor === key) return true;
  preview.drawnFor = key;
  const small = drawCells(preview.picture, preview.size, box, sample);
  const colours = tileColoursOf(small, sample, box, layout);
  if (!colours) return false;
  painter.setColours(colours, layout);
  return "new";
}

/**
 * Where the mosaic cannot be drawn (no WebGL, a context the browser took away, a picture the page
 * may not read, an image that failed): the image itself fades in once it has loaded, and one that
 * failed shows its `alt`. Returns what stops it.
 */
function showPlainly(
  root: HTMLDivElement,
  image: HTMLImageElement,
  settings: MosaicRun["settings"],
  wake: MosaicRun["wake"],
): () => void {
  root.dataset.plain = "";
  const show = () => {
    if (settings.current.hasSource) setState(root, "rest");
  };
  // Every render looks again: an image given back unchanged does not load a second time, and one
  // taken away while the progress goes on leaves the block on its way once more.
  const look = () => {
    const { started, hasSource } = settings.current;
    if (!started) return;
    if (!hasSource) setState(root, "loading");
    else if (image.complete) show();
  };
  look();
  wake.current = look;
  image.addEventListener("load", show);
  image.addEventListener("error", show);
  return () => {
    delete root.dataset.plain;
    wake.current = () => undefined;
    image.removeEventListener("load", show);
    image.removeEventListener("error", show);
  };
}

/**
 * `idle` an empty plate, `loading` while it is on its way, `showing` while the canvas draws it,
 * `rest` once the image itself shows.
 */
function setState(
  root: HTMLDivElement,
  state: "idle" | "loading" | "showing" | "rest",
): void {
  if (root.dataset.state !== state) root.dataset.state = state;
}

/** The element's ink (its `color`) at the opacity its shimmer token gives, every part 0–1. */
function inked(look: CSSStyleDeclaration, prefix: string): Rgba01 {
  const [red, green, blue] = parseColor(look.color);
  const opacity = Number.parseFloat(look.getPropertyValue(`--${prefix}-shimmer`)) || 0;
  return [red / BYTE, green / BYTE, blue / BYTE, opacity];
}
