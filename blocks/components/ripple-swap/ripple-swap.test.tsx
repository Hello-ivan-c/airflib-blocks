import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { type RefObject, StrictMode, useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Gathering, Release } from "../../lib/ripple-discharge";
import { SoundContext } from "../../lib/use-sound";
import { RippleSwap } from "./ripple-swap";

/** One charge as the display drove it: how it gathered, and how it was let go or eased back. */
interface Noted extends Gathering {
  release?: Release;
  relaxed: boolean;
  stopped: boolean;
}

/** The charge needs WebGL and real pictures, which jsdom has neither of: each one is noted. */
const charges: Noted[] = [];
vi.mock("../../lib/ripple-discharge", () => ({
  gather: (plan: Gathering) => {
    const noted: Noted = { ...plan, relaxed: false, stopped: false };
    charges.push(noted);
    return {
      release: (release: Release) => {
        noted.release = release;
      },
      relax: () => {
        noted.relaxed = true;
      },
      stop: () => {
        noted.stopped = true;
      },
    };
  },
}));

/** jsdom has no Web Animations: each `animate` is noted, and its wave ends when the test says. */
function withAnimations() {
  const calls: Keyframe[][] = [];
  let finish: () => void = () => undefined;
  let finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: (keyframes: Keyframe[]) => {
      calls.push(keyframes);
      return { finished, cancel: () => undefined };
    },
  });
  return {
    calls,
    end: async () => {
      finish();
      await act(async () => {
        await finished;
      });
      finished = new Promise<void>((resolve) => {
        finish = resolve;
      });
    },
  };
}

function mockReducedMotion(): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** A box where a test puts it, in screen px. */
function placeAt(
  element: Element,
  left: number,
  top: number,
  width: number,
  height: number,
) {
  element.getBoundingClientRect = () =>
    DOMRect.fromRect({ x: left, y: top, width, height });
}

/** A typed note that lives in each view, to see a leaving view keep what was typed into it. */
function Note({ name }: { name: string }) {
  return <input aria-label={`${name} note`} defaultValue="" />;
}

function Switcher({ origin }: { origin?: RefObject<HTMLElement | null> }) {
  const [view, setView] = useState<"list" | "map">("list");
  return (
    <>
      <RippleSwap view={view} {...(origin ? { origin } : {})} data-testid="display">
        {view === "list" ? <Note name="List" /> : <Note name="Map" />}
      </RippleSwap>
      <button
        type="button"
        onClick={() => {
          setView(view === "list" ? "map" : "list");
        }}
      >
        Switch
      </button>
    </>
  );
}

beforeEach(() => {
  charges.length = 0;
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
});

describe("RippleSwap", () => {
  it("renders with no props", () => {
    const { container } = render(<RippleSwap />);

    expect(container.firstElementChild).toHaveClass("ripple-swap");
  });

  it("merges className and forwards other props to the root", () => {
    render(<RippleSwap className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("ripple-swap", "custom");
  });

  it("keeps the leaving view, as it was and out of reach, until the wave has passed", () => {
    withAnimations();
    render(<Switcher />);
    fireEvent.change(screen.getByLabelText("List note"), { target: { value: "Alfama" } });

    fireEvent.click(screen.getByRole("button", { name: "Switch" }));

    // The new view is the one a screen reader and the keyboard reach at once.
    expect(screen.getByRole("textbox", { name: "Map note" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "List note" })).toBeNull();
    const leaving = screen.getByDisplayValue("Alfama").closest(".ripple-swap__view");
    expect(leaving).toHaveAttribute("inert");
    expect(leaving).toHaveAttribute("aria-hidden", "true");
    // In front of the new one, as it was, until the wave's canvas covers both.
    expect(screen.getByTestId("display")).toHaveAttribute("data-waving");
    expect(charges[0]?.old).toBe(leaving);
    expect(charges[0]?.release?.direction).toBe("out");

    act(() => {
      charges[0]?.release?.onEnd();
    });
    expect(screen.getByTestId("display")).not.toHaveAttribute("data-waving");
    expect(screen.queryByDisplayValue("Alfama")).toBeNull();
    expect(
      screen.getByTestId("display").querySelectorAll(".ripple-swap__view"),
    ).toHaveLength(1);
  });

  it("sends the wave from the centre of the control that was pressed", () => {
    withAnimations();
    render(<Switcher />);
    const display = screen.getByTestId("display");
    const button = screen.getByRole("button", { name: "Switch" });
    placeAt(display, 0, 0, 300, 500);
    placeAt(button, 100, 420, 100, 40);

    fireEvent.pointerDown(button);
    fireEvent.click(button);

    expect(charges[0]?.point).toEqual({ x: 150, y: 440 });
  });

  it("sends the wave from the element given as its origin", () => {
    withAnimations();
    function WithOrigin() {
      const corner = useRef<HTMLSpanElement>(null);
      return (
        <>
          <span ref={corner} data-testid="corner" />
          <Switcher origin={corner} />
        </>
      );
    }
    render(<WithOrigin />);
    placeAt(screen.getByTestId("display"), 0, 0, 300, 500);
    placeAt(screen.getByTestId("corner"), 0, 0, 20, 20);

    fireEvent.click(screen.getByRole("button", { name: "Switch" }));

    expect(charges[0]?.point).toEqual({ x: 10, y: 10 });
  });

  it("sends the wave from the middle of the display when nothing was pressed", () => {
    withAnimations();
    const { rerender } = render(
      <RippleSwap view="list" data-testid="display">
        List
      </RippleSwap>,
    );
    const display = screen.getByTestId("display");
    Object.defineProperty(display, "clientWidth", { value: 300 });
    Object.defineProperty(display, "clientHeight", { value: 500 });

    rerender(
      <RippleSwap view="map" data-testid="display">
        Map
      </RippleSwap>,
    );

    expect(charges[0]?.point).toEqual({ x: 150, y: 250 });
  });

  it("stops a running wave for a newer view, and carries the last one shown into it", () => {
    withAnimations();
    const show = (view: string) => (
      <RippleSwap view={view} data-testid="display">
        {view}
      </RippleSwap>
    );
    const { rerender } = render(show("due"));
    rerender(show("paying"));
    const paying = screen.getByText("paying");

    rerender(show("paid"));

    expect(charges).toHaveLength(2);
    expect(charges[0]?.stopped).toBe(true);
    expect(charges[1]?.old).toBe(paying);
    expect(charges[1]?.release?.next).toBe(screen.getByText("paid"));
    // The view before last is gone at once: only the leaving and the arriving one are left.
    expect(screen.queryByText("due")).toBeNull();
    expect(
      screen.getByTestId("display").querySelectorAll(".ripple-swap__view"),
    ).toHaveLength(2);
  });

  it("takes the wave away at once when the display goes mid-wave", () => {
    withAnimations();
    const { unmount } = render(<Switcher />);
    fireEvent.click(screen.getByRole("button", { name: "Switch" }));

    unmount();

    expect(charges[0]?.stopped).toBe(true);
  });

  it("gathers while pending, then lets the same charge go when the view changes", async () => {
    withAnimations();
    function Paying() {
      const [state, setState] = useState<"idle" | "paying" | "failed">("idle");
      return (
        <>
          <RippleSwap
            view={state === "failed" ? "failed" : "pay"}
            pending={state === "paying"}
            direction="in"
            data-testid="display"
          >
            {state === "failed" ? "Payment failed" : "Due today"}
          </RippleSwap>
          <button
            type="button"
            onClick={() => {
              setState("paying");
            }}
          >
            Pay
          </button>
          <button
            type="button"
            onClick={() => {
              setState("failed");
            }}
          >
            Refuse
          </button>
        </>
      );
    }
    render(<Paying />);
    const shown = screen.getByText("Due today").closest(".ripple-swap__view");

    fireEvent.click(screen.getByRole("button", { name: "Pay" }));
    expect(charges).toHaveLength(1);
    expect(charges[0]?.old).toBe(shown);
    expect(charges[0]?.release).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "Refuse" }));
    await act(async () => {
      await Promise.resolve();
    });
    // The very charge that gathered goes, at once and inwards; nothing new gathers first.
    expect(charges).toHaveLength(1);
    expect(charges[0]?.release).toMatchObject({ direction: "in", atMs: 0 });
    expect(charges[0]?.relaxed).toBe(false);
  });

  it("eases the pull back when pending ends with the view unchanged", async () => {
    withAnimations();
    const { rerender } = render(
      <RippleSwap view="pay" pending>
        Due today
      </RippleSwap>,
    );

    rerender(<RippleSwap view="pay">Due today</RippleSwap>);
    await act(async () => {
      await Promise.resolve();
    });

    expect(charges[0]?.relaxed).toBe(true);
    expect(charges[0]?.release).toBeUndefined();
  });

  it("takes a gathering charge away, with no easing back, when the display goes", async () => {
    withAnimations();
    const { unmount } = render(
      <RippleSwap view="pay" pending>
        Due today
      </RippleSwap>,
    );

    unmount();
    await act(async () => {
      await Promise.resolve();
    });

    expect(charges[0]?.stopped).toBe(true);
    expect(charges[0]?.relaxed).toBe(false);
  });

  it("leaves one charge gathering when React runs its effects twice (Strict Mode)", async () => {
    withAnimations();
    render(
      <StrictMode>
        <RippleSwap view="pay" pending>
          Due today
        </RippleSwap>
      </StrictMode>,
    );
    await act(async () => {
      await Promise.resolve();
    });

    expect(charges.filter((charge) => !charge.stopped && !charge.relaxed)).toHaveLength(
      1,
    );
  });

  it("tells the host once when the wave meets its origin, even if it falls back after", () => {
    withAnimations();
    const onImpact = vi.fn();
    const { rerender } = render(
      <RippleSwap view="due" onImpact={onImpact}>
        Due
      </RippleSwap>,
    );
    rerender(
      <RippleSwap view="paid" onImpact={onImpact}>
        Paid
      </RippleSwap>,
    );
    expect(onImpact).not.toHaveBeenCalled();

    act(() => {
      charges[0]?.release?.onImpact?.();
      charges[0]?.release?.onFail();
    });
    expect(onImpact).toHaveBeenCalledTimes(1);
  });

  it("sounds the answer the moment the view changes, by the wave's direction", () => {
    withAnimations();
    const play = vi.fn();
    const player = { play, warm: () => undefined };
    const swap = (view: string, direction: "out" | "in", sound = true) => (
      <SoundContext.Provider value={player}>
        <RippleSwap view={view} direction={direction} sound={sound}>
          {view}
        </RippleSwap>
      </SoundContext.Provider>
    );
    const { rerender } = render(swap("due", "in"));
    expect(play).not.toHaveBeenCalled();

    rerender(swap("failed", "in"));
    expect(play).toHaveBeenLastCalledWith("wave-in", expect.anything());
    rerender(swap("paid", "out"));
    expect(play).toHaveBeenLastCalledWith("wave-out", expect.anything());
    rerender(swap("due", "out", false));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("cross-fades the views where they stand under reduced motion", () => {
    mockReducedMotion();
    const wave = withAnimations();
    render(<Switcher />);

    fireEvent.click(screen.getByRole("button", { name: "Switch" }));

    expect(wave.calls).toEqual([[{ opacity: 0 }, { opacity: 1 }]]);
    expect(charges).toHaveLength(0);
  });

  it("draws nothing in while pending under reduced motion, and still tells of the impact", () => {
    mockReducedMotion();
    withAnimations();
    const onImpact = vi.fn();
    const paying = (view: string, pending: boolean) => (
      <RippleSwap view={view} pending={pending} onImpact={onImpact}>
        {view}
      </RippleSwap>
    );
    const { rerender } = render(paying("due", true));
    expect(charges).toHaveLength(0);

    rerender(paying("paid", false));

    expect(charges).toHaveLength(0);
    expect(onImpact).toHaveBeenCalledTimes(1);
  });

  it("brings the new view in through a blur where the wave cannot run", async () => {
    const wave = withAnimations();
    render(<Switcher />);
    fireEvent.click(screen.getByRole("button", { name: "Switch" }));

    act(() => {
      charges[0]?.release?.onFail();
    });
    expect(wave.calls).toEqual([
      [
        { opacity: 0, filter: "blur(16px)" },
        { opacity: 1, filter: "blur(0px)" },
      ],
    ]);
    await wave.end();
    expect(screen.queryByLabelText("List note")).toBeNull();
    expect(
      screen.getByTestId("display").querySelectorAll(".ripple-swap__view"),
    ).toHaveLength(1);
  });

  it("changes children in place, with no wave, while the view keeps its name", () => {
    const wave = withAnimations();
    const { rerender } = render(<RippleSwap view="list">One</RippleSwap>);

    rerender(<RippleSwap view="list">Two</RippleSwap>);

    expect(screen.getByText("Two")).toBeInTheDocument();
    expect(wave.calls).toHaveLength(0);
    expect(charges).toHaveLength(0);
  });

  it("simply shows the new view where the browser cannot animate", () => {
    render(<Switcher />);

    fireEvent.click(screen.getByRole("button", { name: "Switch" }));

    expect(screen.getByRole("textbox", { name: "Map note" })).toBeInTheDocument();
    expect(screen.queryByLabelText("List note")).toBeNull();
  });

  it("has no accessibility violations, at rest or while a wave runs", async () => {
    withAnimations();
    const { container } = render(<Switcher />);
    await expectNoA11yViolations(container);

    fireEvent.click(screen.getByRole("button", { name: "Switch" }));
    await expectNoA11yViolations(container);
  });
});
