import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HoldToConfirm } from "./hold-to-confirm";

/** Frames run on fake timers: each advance moves `performance.now()` with them. */
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "setTimeout",
      "clearTimeout",
      "performance",
    ],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

function hold(button: HTMLElement, ms: number): void {
  fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function progressOf(button: HTMLElement): number {
  return Number(button.style.getPropertyValue("--hold-to-confirm-progress") || 0);
}

describe("HoldToConfirm", () => {
  it("is a button named by its words, with how to press it", () => {
    render(<HoldToConfirm>Delete</HoldToConfirm>);

    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toHaveAccessibleDescription("Press and hold");
    expect(button).toHaveAttribute("data-state", "rest");
  });

  it("confirms once held for its time, and not before", () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm holdMs={1000} onConfirm={onConfirm} />);
    const button = screen.getByRole("button");

    hold(button, 600);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(progressOf(button)).toBeGreaterThan(0.5);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute("data-state", "done");
    expect(screen.getByRole("status")).toHaveTextContent("Confirmed");
  });

  it("runs back when let go early, and confirms nothing", () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm holdMs={1000} onConfirm={onConfirm} />);
    const button = screen.getByRole("button");

    hold(button, 400);
    fireEvent.pointerUp(button, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onConfirm).not.toHaveBeenCalled();
    expect(progressOf(button)).toBe(0);
    expect(button).toHaveAttribute("data-state", "rest");
  });

  it("gives up the hold when the finger slides off", () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm holdMs={1000} onConfirm={onConfirm} />);
    const button = screen.getByRole("button");

    hold(button, 300);
    fireEvent.pointerMove(button, { pointerId: 1, clientX: 500, clientY: 500 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("is held with Space too, and its click is not a second press", () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm holdMs={1000} onConfirm={onConfirm} />);
    const button = screen.getByRole("button");

    fireEvent.keyDown(button, { key: " " });
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    fireEvent.keyUp(button, { key: " " });
    fireEvent.click(button, { detail: 0 });

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("confirms at once on a screen reader's activation", () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole("button"), { detail: 0 });

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does nothing when disabled", () => {
    const onConfirm = vi.fn();
    render(<HoldToConfirm disabled holdMs={500} onConfirm={onConfirm} />);
    const button = screen.getByRole("button");

    hold(button, 800);
    fireEvent.click(button, { detail: 0 });

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("empties again after it confirms, ready for the next time", () => {
    render(<HoldToConfirm holdMs={500} />);
    const button = screen.getByRole("button");

    hold(button, 600);
    fireEvent.pointerUp(button, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(button).toHaveAttribute("data-state", "rest");
    expect(progressOf(button)).toBe(0);
  });

  it("sets the radius it is given, and forwards its props", () => {
    render(<HoldToConfirm radius={12} className="custom" data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root).toHaveClass("hold-to-confirm", "custom");
    expect(root.style.getPropertyValue("--hold-to-confirm-radius")).toBe("12px");
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { container } = render(<HoldToConfirm />);

    await expectNoA11yViolations(container);
  });
});
