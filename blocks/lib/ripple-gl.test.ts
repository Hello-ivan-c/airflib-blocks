import { describe, expect, it, vi } from "vitest";

import { createRipplePainter } from "./ripple-gl";

/**
 * jsdom has no WebGL. This stands in for a context that accepts every call, counts the times it
 * is given back, and refuses to read the pictures a test names (as a browser refuses a canvas
 * that holds another site's image).
 */
function canvasWith(unreadable: readonly HTMLCanvasElement[] = []) {
  const givenBack = vi.fn();
  const calls: Record<string, (...given: unknown[]) => unknown> = {
    texImage2D: (...given) => {
      if (unreadable.some((picture) => given.includes(picture))) {
        throw new DOMException("tainted", "SecurityError");
      }
    },
    getExtension: () => ({ loseContext: givenBack }),
  };
  const context = new Proxy(
    {},
    { get: (_target, name) => calls[String(name)] ?? (() => true) },
  );
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "getContext", { value: () => context });
  return { canvas, givenBack };
}

describe("createRipplePainter", () => {
  it("returns nothing where the browser has no WebGL", () => {
    const canvas = document.createElement("canvas");
    Object.defineProperty(canvas, "getContext", { value: () => null });

    expect(createRipplePainter(canvas, document.createElement("canvas"))).toBeUndefined();
  });

  it("sizes the canvas to the old picture and gives the context back when disposed", () => {
    const old = document.createElement("canvas");
    old.width = 640;
    old.height = 480;
    const { canvas, givenBack } = canvasWith();

    const painter = createRipplePainter(canvas, old);

    expect([canvas.width, canvas.height]).toEqual([640, 480]);
    expect(givenBack).not.toHaveBeenCalled();
    painter?.dispose();
    expect(givenBack).toHaveBeenCalledTimes(1);
  });

  it("returns nothing, context given back, for a picture that may not be read", () => {
    const old = document.createElement("canvas");
    const { canvas, givenBack } = canvasWith([old]);

    expect(createRipplePainter(canvas, old)).toBeUndefined();
    expect(givenBack).toHaveBeenCalledTimes(1);
  });

  it("says whether the new picture could be taken", () => {
    const tainted = document.createElement("canvas");
    const { canvas } = canvasWith([tainted]);
    const painter = createRipplePainter(canvas, document.createElement("canvas"));

    expect(painter?.setNext(document.createElement("canvas"))).toBe(true);
    expect(painter?.setNext(tainted)).toBe(false);
  });
});
