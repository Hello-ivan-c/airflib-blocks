/**
 * gather: carries one element's look into another's the way a charge builds and discharges, over
 * the host they both fill. The old element is pictured (lib/liquid-picture) and a canvas laid over
 * the host takes its place (lib/ripple-gl): the picture is drawn in towards a point for as long as
 * it takes, and the air round the point starts to shimmer as the charge grows. Released, the new
 * element is pictured too and a swelling front carries one into the other with a heat shimmer
 * behind: out from the point, or in to it from beyond the edges (lib/ripple-beats times every
 * beat, so each flows into the next). The canvas leaves the moment the new picture rests, so the
 * live element underneath takes over unseen. Never released, the pull eases back instead. Where
 * it cannot run (no WebGL, a picture refused or too late, the graphics card taken away), it says
 * so once and leaves nothing behind.
 * Docs: https://airflib.com/docs/lib#ripple-discharge
 */
import { pictureZone, takePicture } from "./liquid-picture";
import { type Beats, beatsAt, type Direction, smooth } from "./ripple-beats";
import { createRipplePainter, type RippleFrame, type RipplePainter } from "./ripple-gl";

export interface Gathering {
  /** What the canvas is laid over: it fills it, and the point is measured from its corner. */
  host: HTMLElement;
  /** What shows now; it fills the host. */
  old: HTMLElement;
  /** Where it gathers, and where the front leaves from or arrives at, in the host's own px. */
  point: { x: number; y: number };
  /** How long the pull takes to build to most of its strength (about 63%), in ms. */
  gatherMs: number;
  /** How far it bends the pictures: 1 the fullest, 0 a plain wash. */
  strength: number;
  /** How soft the pictures are where the front passes, in the host's own px. */
  blur: number;
  /** The class the canvas takes, for the host's styles to place it. */
  className: string;
  /** Called when it cannot run (no WebGL, the picture refused) before it is released. */
  onFail: () => void;
}

export interface Release {
  /** What shows once it is over; it fills the host. */
  next: HTMLElement;
  /** Out from the point, or in to it from beyond the edges. */
  direction: Direction;
  /** The front goes no sooner than this many ms after the gathering began. */
  atMs: number;
  /** How long the front and its shimmer take, in ms. */
  waveMs: number;
  /**
   * Called once, the moment the front meets the point: as it leaves (out), or as it lands, a
   * breadth from it (in). Where the host makes the thing at the point answer the wave.
   */
  onImpact?: () => void;
  /** Called once it is over and the canvas gone. */
  onEnd: () => void;
  /** Called instead when it cannot run: change some plainer way. */
  onFail: () => void;
}

export interface Charge {
  /** Lets the front go, carrying the old element into `next`. */
  release: (release: Release) => void;
  /** Never released: the pull eases back, then the canvas goes. */
  relax: () => void;
  /** Takes the canvas away at once. */
  stop: () => void;
}

/** The shape of it in the host's own px, at strength 1; see lib/ripple-shader for each. */
const SHAPE = {
  pull: 46,
  core: 44,
  lens: 22,
  breadth: 34,
  haze: 3,
  hazeTail: 320,
  grain: 7,
  drag: 30,
} as const;
/** How far out the pull reaches, as a share of the host's shorter side. */
const REACH_SHARE = 0.75;
/** How strongly the air round the point shimmers at full charge, as a share of the front's shimmer. */
const SIMMER_SHARE = 0.8;
/** How far the crest splits the colours, as a share of its push. */
const SPLIT = 0.04;
/** The front starts or ends this many breadths past the far corner, so its softening has passed. */
const OVERRUN_BREADTHS = 3;
/** Never released, the pull eases back over this long, in ms. */
const RELAX_MS = 420;
/** Pictures that take longer than this are given up on, and the change is made plainly. */
const PICTURE_PATIENCE_MS = 600;
const MS_PER_SECOND = 1000;

/** Starts gathering at once; returns the charge, to release, relax or stop. */
export function gather(plan: Gathering): Charge {
  let stopped = false;
  let frame = 0;
  let painter: RipplePainter | undefined;
  let release: Release | undefined;
  /** When the front leaves, on the page's clock; unknown until the new picture is in. */
  let launch: number | undefined;
  let relaxedAt: number | undefined;
  let struck = false;
  let begin = performance.now();
  const canvas = document.createElement("canvas");
  canvas.className = plan.className;
  canvas.setAttribute("aria-hidden", "true");

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    canvas.remove();
    painter?.dispose();
  };
  const fail = () => {
    if (stopped) return;
    const onFail = release?.onFail ?? plan.onFail;
    stop();
    onFail();
  };
  // The graphics card taken away mid-wave (a sleeping tab, a driver reset) leaves an empty canvas.
  canvas.addEventListener("webglcontextlost", fail);

  const takeNext = (next: HTMLElement) => {
    void pictureOf(next, plan.host, canvas).then((picture) => {
      if (stopped || !painter) return;
      if (!picture || !painter.setNext(picture)) {
        fail();
        return;
      }
      launch = Math.max(performance.now(), begin + (release?.atMs ?? 0));
    });
  };

  /** Draws a frame at a time until the wave has passed, or the pull has eased back. */
  const run = (draw: FrameDrawer) => {
    const tick = (now: number) => {
      const sinceGather = now - begin;
      // The new picture may be in before the front is due (`atMs`): until then it only gathers.
      const sinceLaunch = launch === undefined || now < launch ? undefined : now - launch;
      const direction = release?.direction ?? "out";
      const waveMs = release?.waveMs ?? 0;
      if (sinceLaunch !== undefined && sinceLaunch >= waveMs) {
        stop();
        release?.onEnd();
        return;
      }
      let beats = beatsAt({
        sinceGather,
        gatherMs: plan.gatherMs,
        sinceLaunch,
        waveMs,
        direction,
      });
      if (relaxedAt !== undefined) {
        const held = 1 - smooth(0, RELAX_MS, now - relaxedAt);
        if (held <= 0) {
          stop();
          return;
        }
        beats = { ...beats, pull: beats.pull * held };
      }
      const front = draw(beats, direction, sinceGather);
      // Going out, the front meets the point as it leaves; coming in, once it is a breadth away.
      if (!struck && beats.launched && (direction === "out" || front <= SHAPE.breadth)) {
        struck = true;
        release?.onImpact?.();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  void pictureOf(plan.old, plan.host, canvas).then((picture) => {
    if (stopped) return;
    painter = picture && createRipplePainter(canvas, picture);
    if (!painter) {
      fail();
      return;
    }
    // Canvas px for each of the host's own px: the screen's density, and any zoom around it.
    const scale = canvas.width / Math.max(plan.host.clientWidth, 1);
    const draw = frameDrawer(plan, scale, painter.draw);
    // The gathering starts once there is something to bend: a press shows nothing before.
    begin = performance.now();
    draw({ pull: 0, front: 0, launched: false, swell: 0, haze: 0 }, "out", 0);
    plan.host.append(canvas);
    if (release) takeNext(release.next);
    run(draw);
  });

  return {
    release(next) {
      if (stopped || release) return;
      release = next;
      if (painter) takeNext(next.next);
    },
    relax() {
      if (stopped || release || relaxedAt !== undefined) return;
      if (!painter) stop();
      else relaxedAt = performance.now();
    },
    stop,
  };
}

/**
 * A picture of `element` as it lies over `host` now, or nothing if it cannot be had in time. Where
 * the host is on screen is read at this moment, not kept: between two pictures it may have moved
 * or been scaled (a zoom, a card opening), and a stale place would picture the page beside it.
 * The wave's own `canvas` is what the picture leaves out; everything in the element is in it.
 */
async function pictureOf(
  element: HTMLElement,
  host: HTMLElement,
  canvas: HTMLCanvasElement,
): Promise<HTMLCanvasElement | undefined> {
  const zone = pictureZone(host, host.getBoundingClientRect());
  let patience = 0;
  const late = new Promise<undefined>((resolve) => {
    patience = window.setTimeout(resolve, PICTURE_PATIENCE_MS);
  });
  try {
    return await Promise.race([takePicture(element, zone, canvas), late]);
  } catch {
    return undefined;
  } finally {
    window.clearTimeout(patience);
  }
}

/** Draws the beats as they stand; says where the front is, in the host's own px. */
type FrameDrawer = (beats: Beats, direction: Direction, elapsed: number) => number;

/** Turns the beats into a frame for the painter, in canvas px. */
function frameDrawer(
  plan: Gathering,
  scale: number,
  paint: (frame: RippleFrame) => void,
): FrameDrawer {
  const width = plan.host.clientWidth;
  const height = plan.host.clientHeight;
  const { x, y } = plan.point;
  const corner = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const overrun = SHAPE.breadth * OVERRUN_BREADTHS;
  const bend = plan.strength * scale;
  return (beats, direction, elapsed) => {
    // Out: from the point past the far corner. In: from just outside the far corner (a breadth,
    // so it is seen at once), on through the point until its softening has passed.
    const front =
      direction === "out"
        ? (corner + overrun) * beats.front
        : corner + SHAPE.breadth - (corner + SHAPE.breadth + overrun) * beats.front;
    paint({
      origin: { x: x * scale, y: y * scale },
      gravity: SHAPE.pull * bend * beats.pull,
      core: SHAPE.core * scale,
      reach: Math.min(width, height) * REACH_SHARE * scale,
      front: front * scale,
      launched: Number(beats.launched),
      direction: direction === "out" ? 1 : -1,
      lens: SHAPE.lens * bend * beats.swell,
      breadth: SHAPE.breadth * scale,
      split: SPLIT,
      haze: SHAPE.haze * bend * beats.haze,
      simmer: SHAPE.haze * bend * SIMMER_SHARE * beats.pull,
      // The trail is the pull's: it lets go when the pull does (going out, as the front leaves;
      // coming in, as the front arrives), never while the front is still on its way.
      drag: SHAPE.drag * bend * beats.pull,
      hazeTail: SHAPE.hazeTail * scale,
      grain: SHAPE.grain * scale,
      time: elapsed / MS_PER_SECOND,
      blur: plan.blur * scale * beats.swell,
    });
    return front;
  };
}
