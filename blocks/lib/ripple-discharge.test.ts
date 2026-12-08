import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type Gathering, type Release, gather } from "./ripple-discharge";
import type { RippleFrame } from "./ripple-gl";

const WAVE_MS = 1000;
/** Longer than any wave here, a relaxing pull or the patience for a picture. */
const LONG_MS = 2000;
const PATIENCE_MS = 600;
const FRAME_MS = 16;

/** jsdom has no WebGL and draws no pictures: both are stood in for, and a test says what each gives. */
const stage = vi.hoisted(() => ({
  /** What `takePicture` answers with; a test may make it late or refuse. */
  picture: (): Promise<HTMLCanvasElement | undefined> =>
    Promise.resolve(document.createElement("canvas")),
  webgl: true,
  nextReadable: true,
  frames: new Array<RippleFrame>(),
  disposals: 0,
}));

vi.mock("./liquid-picture", () => ({
  pictureZone: () => ({}),
  takePicture: () => stage.picture(),
}));

vi.mock("./ripple-gl", () => ({
  createRipplePainter: () =>
    stage.webgl
      ? {
          draw: (frame: RippleFrame) => stage.frames.push(frame),
          setNext: () => stage.nextReadable,
          dispose: () => stage.disposals++,
        }
      : undefined,
}));

/** A host 300 by 200, which jsdom would not lay out. */
function hostOf(): HTMLElement {
  const host = document.createElement("div");
  Object.defineProperty(host, "clientWidth", { value: 300 });
  Object.defineProperty(host, "clientHeight", { value: 200 });
  document.body.append(host);
  return host;
}

function plan(host: HTMLElement, onFail = vi.fn()): Gathering {
  return {
    host,
    old: document.createElement("div"),
    point: { x: 10, y: 10 },
    gatherMs: 200,
    strength: 1,
    blur: 16,
    className: "wave",
    onFail,
  };
}

function release(direction: Release["direction"] = "out") {
  return {
    next: document.createElement("div"),
    direction,
    atMs: 0,
    waveMs: WAVE_MS,
    onImpact: vi.fn(),
    onEnd: vi.fn(),
    onFail: vi.fn(),
  };
}

const canvasIn = (host: HTMLElement) => host.querySelector("canvas.wave");
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
  stage.picture = () => Promise.resolve(document.createElement("canvas"));
  stage.webgl = true;
  stage.nextReadable = true;
  stage.frames.length = 0;
  stage.disposals = 0;
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe("gather", () => {
  it("lays its canvas over the host once the picture is in, and keeps drawing the pull", async () => {
    const host = hostOf();
    gather(plan(host));
    expect(canvasIn(host)).toBeNull();

    await pass(LONG_MS);

    expect(canvasIn(host)).toHaveAttribute("aria-hidden", "true");
    expect(stage.frames.at(0)?.gravity).toBe(0);
    expect(stage.frames.at(-1)?.gravity).toBeGreaterThan(0);
    expect(stage.frames.at(-1)?.launched).toBe(0);
  });

  it("released, runs the wave to its end and leaves nothing behind", async () => {
    const host = hostOf();
    const wave = release();
    gather(plan(host)).release(wave);

    await pass(WAVE_MS / 2);
    expect(stage.frames.at(-1)?.launched).toBe(1);
    expect(wave.onEnd).not.toHaveBeenCalled();

    await pass(WAVE_MS);
    expect(wave.onImpact).toHaveBeenCalledTimes(1);
    expect(wave.onEnd).toHaveBeenCalledTimes(1);
    expect(wave.onFail).not.toHaveBeenCalled();
    expect(canvasIn(host)).toBeNull();
    expect(stage.disposals).toBe(1);
  });

  it("holds the front back until `atMs` has passed since the gathering began", async () => {
    const host = hostOf();
    const wave = { ...release(), atMs: 340 };
    gather(plan(host)).release(wave);

    await pass(300);
    expect(stage.frames.at(-1)?.launched).toBe(0);
    expect(wave.onImpact).not.toHaveBeenCalled();

    await pass(100);
    expect(stage.frames.at(-1)?.launched).toBe(1);
    expect(wave.onImpact).toHaveBeenCalledTimes(1);
  });

  it("tells of the impact as the front leaves going out, and only as it lands coming in", async () => {
    const out = release("out");
    const inwards = release("in");
    gather(plan(hostOf())).release(out);
    gather(plan(hostOf())).release(inwards);

    await pass(FRAME_MS * 2);
    expect(out.onImpact).toHaveBeenCalledTimes(1);
    expect(inwards.onImpact).not.toHaveBeenCalled();

    await pass(WAVE_MS);
    expect(inwards.onImpact).toHaveBeenCalledTimes(1);
  });

  it("never released, eases the pull back and takes the canvas away", async () => {
    const host = hostOf();
    const onFail = vi.fn();
    const charge = gather(plan(host, onFail));
    await pass(LONG_MS);
    const gathered = stage.frames.at(-1)?.gravity ?? 0;

    charge.relax();
    await pass(FRAME_MS * 4);
    expect(stage.frames.at(-1)?.gravity).toBeLessThan(gathered);
    expect(canvasIn(host)).not.toBeNull();

    await pass(LONG_MS);
    expect(canvasIn(host)).toBeNull();
    expect(stage.disposals).toBe(1);
    expect(onFail).not.toHaveBeenCalled();
  });

  it("stopped before its picture is in, never shows", async () => {
    const host = hostOf();
    const onFail = vi.fn();
    gather(plan(host, onFail)).stop();

    await pass(LONG_MS);

    expect(canvasIn(host)).toBeNull();
    expect(stage.frames).toHaveLength(0);
    expect(onFail).not.toHaveBeenCalled();
  });

  it("says once that it cannot run without WebGL: to the gathering, or to its release", async () => {
    stage.webgl = false;
    const waiting = vi.fn();
    gather(plan(hostOf(), waiting));
    const released = vi.fn();
    const wave = release();
    gather(plan(hostOf(), released)).release(wave);

    await pass(LONG_MS);

    expect(waiting).toHaveBeenCalledTimes(1);
    expect(released).not.toHaveBeenCalled();
    expect(wave.onFail).toHaveBeenCalledTimes(1);
    expect(wave.onEnd).not.toHaveBeenCalled();
  });

  it("gives up on a picture that is refused, or takes too long", async () => {
    stage.picture = () => Promise.reject(new Error("refused"));
    const refused = vi.fn();
    gather(plan(hostOf(), refused));
    await pass(0);
    expect(refused).toHaveBeenCalledTimes(1);

    stage.picture = () => new Promise(() => undefined);
    const late = vi.fn();
    gather(plan(hostOf(), late));
    await pass(PATIENCE_MS - 1);
    expect(late).not.toHaveBeenCalled();
    await pass(1);
    expect(late).toHaveBeenCalledTimes(1);
  });

  it("falls back, canvas gone, when the new picture may not be read", async () => {
    stage.nextReadable = false;
    const host = hostOf();
    const wave = release();
    gather(plan(host)).release(wave);

    await pass(LONG_MS);

    expect(wave.onFail).toHaveBeenCalledTimes(1);
    expect(wave.onEnd).not.toHaveBeenCalled();
    expect(canvasIn(host)).toBeNull();
    expect(stage.disposals).toBe(1);
  });

  it("falls back when the graphics card is taken away, but not for its own letting go", async () => {
    const host = hostOf();
    const onFail = vi.fn();
    const charge = gather(plan(host, onFail));
    await pass(FRAME_MS);
    const canvas = canvasIn(host);

    canvas?.dispatchEvent(new Event("webglcontextlost"));
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(canvasIn(host)).toBeNull();

    // Giving the context back (dispose) raises the same event: by then it is over.
    charge.stop();
    canvas?.dispatchEvent(new Event("webglcontextlost"));
    expect(onFail).toHaveBeenCalledTimes(1);
  });
});
