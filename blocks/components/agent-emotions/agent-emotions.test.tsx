import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FACE_EMOTIONS } from "../../lib/face-emotions";
import type * as FacePoseModule from "../../lib/face-pose";
import { nudgeFace } from "../../lib/face-pose";
import { AgentEmotions } from "./agent-emotions";

// The dip before a new expression, watched: the real one runs, and the test counts it.
vi.mock("../../lib/face-pose", async (importOriginal) => {
  const actual = await importOriginal<typeof FacePoseModule>();
  return { ...actual, nudgeFace: vi.fn(actual.nudgeFace) };
});

const STYLESHEET = readFileSync(join(import.meta.dirname, "agent-emotions.css"), "utf8");

function mouthOf(container: HTMLElement): string | null | undefined {
  return container.querySelector('[data-part="mouth"]')?.getAttribute("d");
}

function bodyOf(container: HTMLElement): HTMLElement {
  const body = container.querySelector<HTMLElement>(".agent-emotions__body");
  if (!body) throw new Error("no body");
  return body;
}

function canvasOf(container: HTMLElement): HTMLCanvasElement {
  const canvas = container.querySelector("canvas");
  if (!canvas) throw new Error("no canvas");
  return canvas;
}

/** Spies on the window, put back after each test (the shared setup's own mocks stay). */
const restores: (() => void)[] = [];

/** Frames run only when the test says, at the time it says. */
function controlFrames() {
  const waiting = new Map<number, FrameRequestCallback>();
  let next = 1;
  let now = performance.now();
  const ask = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    const id = next;
    next += 1;
    waiting.set(id, callback);
    return id;
  });
  const cancel = vi
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation((id) => waiting.delete(id));
  restores.push(
    () => {
      ask.mockRestore();
    },
    () => {
      cancel.mockRestore();
    },
  );
  return {
    cancel,
    pending: () => waiting.size,
    waitingIds: () => [...waiting.keys()],
    /** Runs the frames asked for so far, one frame of a 60 Hz screen later. */
    step() {
      now += 1000 / 60;
      const due = [...waiting.values()];
      waiting.clear();
      act(() => {
        for (const callback of due) callback(now);
      });
    },
  };
}

function reduceMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      onchange: null,
    })),
  );
}

/** A browser with WebGL, as far as the fog asks of it, and a 2D canvas that reads colours. */
function fakeWebGl() {
  const colors: number[][] = [];
  const loseContext = vi.fn();
  const gl = {
    createProgram: () => ({}),
    createShader: () => ({}),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: () => true,
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: () => true,
    deleteShader: vi.fn(),
    deleteProgram: vi.fn(),
    useProgram: vi.fn(),
    createBuffer: () => ({}),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    deleteBuffer: vi.fn(),
    getAttribLocation: () => 0,
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    getUniformLocation: (_program: unknown, name: string) => name,
    viewport: vi.fn(),
    clearColor: vi.fn(),
    clear: vi.fn(),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: (name: string, red: number, green: number, blue: number) => {
      if (name === "uColor") colors.push([red, green, blue]);
    },
    drawArrays: vi.fn(),
    getExtension: (name: string) =>
      name === "WEBGL_lose_context" ? { loseContext } : null,
  };
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    writable: true,
    value: (kind: string) => (kind === "webgl" ? gl : { fillStyle: "" }),
  });
  return { colors, loseContext, gl };
}

/** Observers that the test triggers itself, and that say whether they were let go. */
function fakeObservers() {
  const made: { callback: (entries: unknown[]) => void; disconnect: () => void }[] = [];
  class Observer {
    disconnect = vi.fn();
    callback: (entries: unknown[]) => void;
    constructor(callback: (entries: unknown[]) => void) {
      this.callback = callback;
      made.push(this);
    }
    observe = vi.fn();
  }
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("ResizeObserver", Observer);
  return made;
}

beforeEach(() => {
  vi.mocked(nudgeFace).mockClear();
});

afterEach(() => {
  for (const restore of restores.splice(0)) restore();
  vi.unstubAllGlobals();
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    writable: true,
    value: () => null,
  });
  document.head.querySelectorAll("style[data-test]").forEach((style) => {
    style.remove();
  });
});

describe("AgentEmotions", () => {
  it("renders a neutral, quiet character on its body with no props", () => {
    const { container } = render(<AgentEmotions />);
    const root = container.firstElementChild;

    expect(root).toHaveClass("agent-emotions");
    expect(root).toHaveAttribute("data-emotion", "neutral");
    expect(root).not.toHaveAttribute("data-speaking");
    expect(root).toHaveAttribute("data-body");
    expect(screen.getByRole("img", { name: "Agent: neutral" })).toBe(root);
  });

  it("draws a different face for a different emotion", () => {
    const neutral = mouthOf(render(<AgentEmotions />).container);
    const happy = mouthOf(render(<AgentEmotions emotion="happy" />).container);

    expect(happy).not.toBe(neutral);
  });

  it("names the new emotion when it changes", () => {
    const { container, rerender } = render(<AgentEmotions emotion="happy" />);
    rerender(<AgentEmotions emotion="sad" speaking />);

    expect(container.firstElementChild).toHaveAttribute("data-emotion", "sad");
    expect(screen.getByRole("img", { name: "Agent: sad, speaking" })).toBeInTheDocument();
  });

  it("opens the mouth of a speaking face, and says so", () => {
    const quiet = mouthOf(render(<AgentEmotions emotion="sad" />).container);
    const { container } = render(<AgentEmotions emotion="sad" speaking />);

    expect(mouthOf(container)).not.toBe(quiet);
    expect(container.firstElementChild).toHaveAttribute("data-speaking");
    expect(screen.getByRole("img", { name: "Agent: sad, speaking" })).toBeInTheDocument();
  });

  it("with reduced motion, shows a new expression at once and then rests", () => {
    reduceMotion();
    const frames = controlFrames();
    const sad = mouthOf(render(<AgentEmotions emotion="sad" />).container);
    const { container, rerender } = render(<AgentEmotions emotion="happy" />);
    frames.step();

    expect(frames.pending()).toBe(0);

    rerender(<AgentEmotions emotion="sad" />);
    frames.step();

    expect(mouthOf(container)).toBe(sad);
    expect(frames.pending()).toBe(0);
  });

  it("dips once for a new pose of your own, and not again for an equal one", () => {
    const frames = controlFrames();
    const { container, rerender } = render(
      <AgentEmotions emotion={{ ...FACE_EMOTIONS.happy, mouthOpen: 3 }} />,
    );
    frames.step();

    expect(screen.getByRole("img", { name: "Agent: custom" })).toBe(
      container.firstElementChild,
    );
    expect(nudgeFace).not.toHaveBeenCalled();

    rerender(<AgentEmotions emotion={{ ...FACE_EMOTIONS.happy, mouthOpen: 3 }} />);
    frames.step();
    frames.step();

    expect(nudgeFace).not.toHaveBeenCalled();

    rerender(<AgentEmotions emotion={{ ...FACE_EMOTIONS.happy, mouthOpen: 5 }} />);
    frames.step();

    expect(nudgeFace).toHaveBeenCalledTimes(1);
  });

  it("switches each part off by itself", () => {
    const { container } = render(<AgentEmotions body={false} brows={false} />);
    const root = container.firstElementChild;

    expect(root).not.toHaveAttribute("data-body");
    expect(root).not.toHaveAttribute("data-brows");
    expect(root).toHaveAttribute("data-eyes");
    expect(root).toHaveAttribute("data-mouth");
  });

  it("hides the tears and the light with the eyes, and the tongue with the mouth", () => {
    const style = document.createElement("style");
    style.dataset.test = "";
    style.textContent = STYLESHEET;
    document.head.append(style);
    const { container } = render(<AgentEmotions eyes={false} mouth={false} />);
    const opacityOf = (selector: string) => {
      const part = container.querySelector(selector);
      if (!part) throw new Error(`no ${selector}`);
      return getComputedStyle(part).opacity;
    };

    for (const hidden of [
      ".agent-emotions__eye",
      ".agent-emotions__tear",
      ".agent-emotions__sparkle",
      ".agent-emotions__mouth",
      ".agent-emotions__mouth-inside",
      ".agent-emotions__lick",
    ]) {
      expect(opacityOf(hidden)).toBe("0");
    }
    expect(opacityOf(".agent-emotions__brow")).not.toBe("0");
  });

  it("draws a part your own way when given one", () => {
    const { container } = render(
      <AgentEmotions parts={{ eye: () => "M0 0L4 0L4 4L0 4Z" }} emotion="happy" />,
    );

    expect(container.querySelector('[data-part="leftEye"]')).toHaveAttribute(
      "d",
      "M0 0L4 0L4 4L0 4Z",
    );
    expect(container.querySelector('[data-part="leftBrow"]')).toHaveAttribute("d");
  });

  it("merges className and forwards other props to the root", () => {
    render(<AgentEmotions className="custom" data-testid="root" aria-label="Helper" />);

    expect(screen.getByTestId("root")).toHaveClass("agent-emotions", "custom");
    expect(screen.getByRole("img", { name: "Helper" })).toBeInTheDocument();
  });

  describe("the body", () => {
    it("keeps the plain disc, in the mood's colour, where WebGL is missing", () => {
      const frames = controlFrames();
      const { container } = render(<AgentEmotions emotion="sad" />);
      frames.step();
      const body = bodyOf(container);

      expect(body).not.toHaveAttribute("data-drawn");
      expect(body.querySelector("canvas")).toBeNull();
      expect(body.style.getPropertyValue("--agent-emotions-mood")).toBe(
        `rgb(${String(FACE_EMOTIONS.sad.bodyRed)} ${String(FACE_EMOTIONS.sad.bodyGreen)} ${String(FACE_EMOTIONS.sad.bodyBlue)})`,
      );
    });

    it("draws the fog in its place once it can, in the mood's colour", () => {
      const { colors } = fakeWebGl();
      const frames = controlFrames();
      const { container } = render(<AgentEmotions />);
      frames.step();

      expect(bodyOf(container)).toHaveAttribute("data-drawn");
      expect(colors.at(-1)?.[0]).toBeCloseTo(FACE_EMOTIONS.neutral.bodyRed / 255);
    });

    it("takes your colour for the body over every mood's", () => {
      const { colors } = fakeWebGl();
      const frames = controlFrames();
      // jsdom does not inherit custom properties: the token is set where the component reads it.
      const style = document.createElement("style");
      style.dataset.test = "";
      style.textContent =
        ".agent-emotions .agent-emotions__body { --agent-emotions-body: #ff0000; }";
      document.head.append(style);
      render(<AgentEmotions emotion="sad" />);
      frames.step();

      expect(colors.at(-1)).toEqual([1, 0, 0]);
    });

    it("shows the plain disc while the browser has taken the fog away, and draws it again", () => {
      fakeWebGl();
      const frames = controlFrames();
      const { container } = render(<AgentEmotions />);
      frames.step();
      const lost = new Event("webglcontextlost", { cancelable: true });
      act(() => {
        canvasOf(container).dispatchEvent(lost);
      });

      expect(lost.defaultPrevented).toBe(true);
      expect(bodyOf(container)).not.toHaveAttribute("data-drawn");

      act(() => {
        canvasOf(container).dispatchEvent(new Event("webglcontextrestored"));
      });
      frames.step();

      expect(bodyOf(container)).toHaveAttribute("data-drawn");
    });

    it("with reduced motion, draws again when its size or its colour changes", () => {
      reduceMotion();
      const { colors } = fakeWebGl();
      const observers = fakeObservers();
      const frames = controlFrames();
      const { container } = render(<AgentEmotions />);
      frames.step();

      expect(frames.pending()).toBe(0);

      for (const observer of observers) {
        act(() => {
          observer.callback([
            { isIntersecting: true, contentRect: { width: 300, height: 300 } },
          ]);
        });
      }

      expect(frames.pending()).toBe(1);

      frames.step();
      const drawn = colors.length;
      fireEvent(canvasOf(container), new Event("transitionrun"));
      frames.step();

      expect(colors.length).toBe(drawn + 1);
    });
  });

  it("lets go of its frame, its observers and its graphics context when it goes", () => {
    const { loseContext } = fakeWebGl();
    const observers = fakeObservers();
    const frames = controlFrames();
    const { container, unmount } = render(<AgentEmotions />);
    const [frame] = frames.waitingIds();
    const body = bodyOf(container);
    unmount();

    expect(frames.cancel).toHaveBeenCalledWith(frame);
    expect(observers.length).toBeGreaterThan(0);
    for (const observer of observers) expect(observer.disconnect).toHaveBeenCalled();
    expect(loseContext).toHaveBeenCalled();
    expect(body.querySelector("canvas")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<AgentEmotions emotion="joyful" speaking />);

    await expectNoA11yViolations(container);
  });

  it("has no accessibility violations without its body", async () => {
    const { container } = render(<AgentEmotions emotion="crying" body={false} />);

    await expectNoA11yViolations(container);
  });

  it("sizes the body around the face, and the face on its own", () => {
    const { container } = render(<AgentEmotions bodySize={100} faceSize={100} />);
    const bodyBox = container.querySelector<HTMLElement>(".agent-emotions__body");
    const bodyScale = container.querySelector(".agent-emotions__face > g");
    const featureScale = container.querySelector('[data-part="bodyAt"] > g');

    // 1.5 times the fog's span of 1.3 squares; the features 1.5 in all, so 1 inside the body's 1.5.
    expect(Number(bodyBox?.style.getPropertyValue("--agent-emotions-span"))).toBeCloseTo(
      1.95,
    );
    expect(bodyScale?.getAttribute("transform")).toContain("scale(1.5)");
    expect(featureScale?.getAttribute("transform")).toContain("scale(1)");
  });

  it("keeps the face's own size with no body to size", () => {
    const { container } = render(<AgentEmotions body={false} bodySize={100} />);
    const bodyScale = container.querySelector(".agent-emotions__face > g");

    expect(bodyScale?.getAttribute("transform")).toContain("scale(1)");
  });
});
