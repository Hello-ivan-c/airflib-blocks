import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SoundContext } from "../../lib/use-sound";
import { LocateButton } from "./locate-button";

describe("LocateButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props", () => {
    render(<LocateButton />);

    expect(screen.getByRole("button", { name: /Use current location/ })).toHaveClass(
      "locate-button",
    );
  });

  it("merges className and forwards other props to the root", () => {
    render(<LocateButton className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("locate-button", "custom");
  });

  it("sets the radius it is given", () => {
    render(<LocateButton radius={20} data-testid="root" />);

    expect(
      screen.getByTestId("root").style.getPropertyValue("--locate-button-radius"),
    ).toBe("20px");
  });

  it("looks, hands on what it found, then rests again", async () => {
    const onLocated = vi.fn();
    render(
      <LocateButton
        sound={false}
        onLocate={() => "Lisbon"}
        onLocated={onLocated}
        data-testid="root"
      />,
    );
    const button = screen.getByTestId("root");

    fireEvent.click(button);
    expect(button).toHaveAttribute("data-phase", "locating");
    expect(button).toHaveTextContent("Finding you...");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(button).toHaveAttribute("data-phase", "found");
    expect(onLocated).toHaveBeenCalledWith("Lisbon");
    // Busy, it ignores presses.
    fireEvent.click(button);
    expect(onLocated).toHaveBeenCalledTimes(1);
    // The pin is left to be seen whole: found holds for 1.7 s, then the arrow comes back.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1699);
    });
    expect(button).toHaveAttribute("data-phase", "found");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(button).toHaveAttribute("data-phase", "idle");
  });

  it("says it could not find you, takes a press to try again, then rests", async () => {
    const onLocated = vi.fn();
    const onLocate = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce("Porto");
    render(
      <LocateButton
        sound={false}
        onLocate={onLocate}
        onLocated={onLocated}
        data-testid="root"
      />,
    );
    const button = screen.getByTestId("root");

    fireEvent.click(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(button).toHaveAttribute("data-phase", "failed");
    expect(button).toHaveTextContent("Couldn't find you. Try again");
    expect(button).not.toHaveAttribute("aria-disabled");

    // A retry is not cut short by the failure's way back to rest.
    fireEvent.click(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(button).toHaveAttribute("data-phase", "found");
    expect(onLocated).toHaveBeenCalledWith("Porto");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(button).toHaveAttribute("data-phase", "idle");
  });

  it("says location access is off when the browser was refused it", async () => {
    class FakePositionError extends Error {
      readonly PERMISSION_DENIED = 1;
      constructor(readonly code: number) {
        super("denied");
      }
    }
    vi.stubGlobal("GeolocationPositionError", FakePositionError);
    render(
      <LocateButton
        sound={false}
        onLocate={() => Promise.reject(new FakePositionError(1))}
        data-testid="root"
      />,
    );

    fireEvent.click(screen.getByTestId("root"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId("root")).toHaveAttribute("data-phase", "denied");
    expect(screen.getByTestId("root")).toHaveTextContent("Location access is off");
    vi.unstubAllGlobals();
  });

  it("follows the phase your app sets, and leaves the press to you", () => {
    const onClick = vi.fn();
    const onLocate = vi.fn();
    const { rerender } = render(
      <LocateButton
        phase="idle"
        sound={false}
        onClick={onClick}
        onLocate={onLocate}
        data-testid="root"
      />,
    );

    fireEvent.click(screen.getByTestId("root"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onLocate).not.toHaveBeenCalled();
    rerender(
      <LocateButton phase="found" sound={false} onClick={onClick} data-testid="root" />,
    );

    expect(screen.getByTestId("root")).toHaveAttribute("data-phase", "found");
    expect(screen.getByTestId("root")).toHaveTextContent("Found you");
  });

  it("pushes the tile under the glyph as the arrow swings down, and lets it come to rest", () => {
    const { container, rerender } = render(<LocateButton phase="idle" sound={false} />);
    const tile = container.querySelector<HTMLElement>(".locate-button__mark");
    if (!tile) throw new Error("no tile");
    const turn = () => Number(tile.style.getPropertyValue("--locate-button-tile-turn"));
    const squash = () =>
      Number(tile.style.getPropertyValue("--locate-button-tile-squash"));

    rerender(<LocateButton phase="found" sound={false} />);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    // The arrow swings clockwise, down to the pin: the tile turns the other way.
    expect(turn()).toBeLessThan(0);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(turn()).toBe(0);
    expect(squash()).toBe(0);
  });

  describe("the found sound", () => {
    const withPlayer = (phase: "idle" | "found" | "failed" | "denied", sound = true) => {
      const player = { play: vi.fn(), warm: vi.fn() };
      const ui = (next: typeof phase) => (
        <SoundContext.Provider value={player}>
          <LocateButton phase={next} sound={sound} />
        </SoundContext.Provider>
      );
      const { rerender } = render(ui("idle"));
      rerender(ui(phase));
      return player;
    };

    it("is called by the motion, as the arrow comes to point down, and once", () => {
      const player = withPlayer("found");
      // The answer is in, the arrow has only started down: not yet.
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(player.play).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(900);
      });
      expect(player.play.mock.calls).toEqual([["found", {}]]);

      // The pin sets down and the tile wobbles out: nothing more is said.
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(player.play).toHaveBeenCalledTimes(1);
    });

    it("is called at once with reduced motion, as the pin appears", () => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("reduced-motion"),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      const player = withPlayer("found");
      expect(player.play.mock.calls).toEqual([["found", {}]]);
      vi.unstubAllGlobals();
    });

    it("is never called for a lookup that failed or was refused", () => {
      for (const phase of ["failed", "denied"] as const) {
        const player = withPlayer(phase);
        act(() => {
          vi.advanceTimersByTime(4000);
        });
        expect(player.play).not.toHaveBeenCalled();
      }
    });

    it("stays silent with sound off", () => {
      const player = withPlayer("found", false);
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(player.play).not.toHaveBeenCalled();
    });
  });

  it("speaks the words it is given, and keeps the rest", () => {
    render(<LocateButton labels={{ title: "Cerca de mí" }} />);

    expect(screen.getByRole("button", { name: /Cerca de mí/ })).toHaveTextContent(
      "Find places near you",
    );
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { container } = render(<LocateButton />);

    await expectNoA11yViolations(container);
  });
});
