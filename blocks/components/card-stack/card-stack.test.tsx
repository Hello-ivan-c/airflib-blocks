import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { CardStack } from ".";

const pointer = { pointerId: 1, isPrimary: true, clientY: 100 };

/** Says whether the visitor asked for reduced motion, and lets a drag capture its pointer. */
function setReducedMotion(reduced: boolean): void {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduced && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }));
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn().mockReturnValue(true);
  Element.prototype.releasePointerCapture = vi.fn();
}

function find(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} missing`);
  return element;
}

function tap(element: HTMLElement): void {
  fireEvent.pointerDown(element, { ...pointer, clientX: 100 });
  fireEvent.pointerUp(element, { ...pointer, clientX: 100 });
}

/** Drag the card well past its threshold and let go. */
function fling(element: HTMLElement): void {
  fireEvent.pointerDown(element, { ...pointer, clientX: 100 });
  fireEvent.pointerMove(element, { ...pointer, clientX: 100 + FLING_PX });
  fireEvent.pointerUp(element, { ...pointer, clientX: 100 + FLING_PX });
}

const FLING_PX = 120;
/** A card glide five times our own, as a page with a slow theme would have it. */
const SLOW_GLIDE = "2.4s";
const SLOW_GLIDE_MS = 2400;
/** Past the little a new front card is held after its glide. */
const AFTER_GLIDE_MS = 200;
const FRONT = ".card-stack__card[data-active]";
const ON_ITS_WAY = ".card-stack__slot[data-lift]";
const STACK = ".card-stack";

describe("CardStack", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props: a deck of the sample cards, the first in front", () => {
    const { container } = render(<CardStack />);

    expect(container.firstElementChild).toHaveClass("card-stack");
    expect(find(container, STACK)).not.toHaveAttribute("data-open");
    expect(find(container, FRONT)).toHaveAttribute("aria-label", "Lisbon golden hour");
  });

  it("merges className, forwards props, and sets the radius it is given", () => {
    render(<CardStack className="custom" radius={20} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root).toHaveClass("card-stack", "custom");
    expect(root.style.getPropertyValue("--card-stack-radius")).toBe("20px");
  });

  it("takes the next card in hand while the last one is still on its way", () => {
    setReducedMotion(false);
    const onSwap = vi.fn();
    const onValueChange = vi.fn();
    const { container } = render(
      <CardStack onSwap={onSwap} onValueChange={onValueChange} sound={false} />,
    );

    fling(find(container, FRONT));
    expect(container.querySelectorAll(ON_ITS_WAY)).toHaveLength(1);
    fling(find(container, FRONT));

    expect(onSwap.mock.calls).toEqual([[0], [1]]);
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    // Each on its own way: the second fling did not cut the first card's short.
    expect(container.querySelectorAll(ON_ITS_WAY)).toHaveLength(2);
  });

  it("flicked round a short deck, takes a card still on its way back in hand", () => {
    setReducedMotion(false);
    const pair = [
      { id: "one", title: "One", description: "First" },
      { id: "two", title: "Two", description: "Second" },
    ];
    const onValueChange = vi.fn();
    const { container } = render(
      <CardStack items={pair} onValueChange={onValueChange} sound={false} />,
    );

    fling(find(container, FRONT));
    fling(find(container, FRONT));

    // The first card is in front again: it is the one held now, and no longer on its way.
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    expect(find(container, FRONT)).toHaveAttribute("aria-label", "One");
    expect(find(container, ON_ITS_WAY).firstElementChild).toHaveAttribute(
      "aria-label",
      "Two",
    );
    expect(container.querySelectorAll(ON_ITS_WAY)).toHaveLength(1);
  });

  it("tells you of a tap on the front card, and of Enter", () => {
    setReducedMotion(true);
    const onOpen = vi.fn();
    const { container } = render(
      <CardStack defaultValue={1} onOpen={onOpen} sound={false} />,
    );

    tap(find(container, FRONT));
    expect(onOpen).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(find(container, STACK), { key: "Enter" });
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it("with nothing to open, swipes on Enter", () => {
    setReducedMotion(true);
    const onValueChange = vi.fn();
    const { container } = render(
      <CardStack onValueChange={onValueChange} sound={false} />,
    );

    fireEvent.keyDown(find(container, STACK), { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(1);
  });

  it("hands over its front card's element, and moves it to each new front card", () => {
    setReducedMotion(true);
    const frontRef = createRef<HTMLDivElement>();
    const { container } = render(<CardStack frontRef={frontRef} sound={false} />);

    expect(frontRef.current).toHaveAttribute("data-role", "front");
    expect(frontRef.current?.firstElementChild).toHaveAttribute(
      "aria-label",
      "Lisbon golden hour",
    );

    fling(find(container, FRONT));
    expect(frontRef.current?.firstElementChild).toHaveAttribute(
      "aria-label",
      "Kyoto temple loop",
    );
  });

  it("open: hides its front card, lets the cards behind give way, and takes no keys", () => {
    setReducedMotion(true);
    const onValueChange = vi.fn();
    const { container } = render(
      <CardStack open onValueChange={onValueChange} sound={false} />,
    );
    const stack = find(container, STACK);

    expect(stack).toHaveAttribute("data-open");
    expect(stack).toHaveAttribute("data-front-hidden");
    expect(stack).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(stack, { key: "ArrowRight" });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("frontHidden: hides the front card alone, and still swipes", () => {
    setReducedMotion(true);
    const onValueChange = vi.fn();
    const { container } = render(
      <CardStack frontHidden onValueChange={onValueChange} sound={false} />,
    );
    const stack = find(container, STACK);

    expect(stack).toHaveAttribute("data-front-hidden");
    expect(stack).not.toHaveAttribute("data-open");
    fireEvent.keyDown(stack, { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenLastCalledWith(1);
  });

  it("frontHidden: a tap or Enter opens nothing while something folds back into the card", () => {
    setReducedMotion(true);
    const onOpen = vi.fn();
    const { container } = render(<CardStack frontHidden onOpen={onOpen} sound={false} />);

    tap(find(container, FRONT));
    fireEvent.keyDown(find(container, STACK), { key: "Enter" });
    expect(onOpen).not.toHaveBeenCalled();
  });

  // jsdom works out no `calc()` and runs no transition: this proves that the deck waits for the
  // time its styles hold, given as a browser computes it.
  it("says a new front card has settled once its own CSS glide is over, however long", () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    const onSettle = vi.fn();
    const { container } = render(<CardStack onSettle={onSettle} sound={false} />);
    find(container, STACK).style.setProperty("--card-stack-slot-duration", SLOW_GLIDE);

    fling(find(container, FRONT));
    act(() => {
      vi.advanceTimersByTime(SLOW_GLIDE_MS - 1);
    });
    expect(onSettle).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(AFTER_GLIDE_MS);
    });
    expect(onSettle).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("settles a new value from outside too, and only the last of a quick run", () => {
    setReducedMotion(true);
    vi.useFakeTimers();
    const onSettle = vi.fn();
    const { rerender } = render(<CardStack value={0} onSettle={onSettle} />);

    rerender(<CardStack value={1} onSettle={onSettle} />);
    rerender(<CardStack value={2} onSettle={onSettle} />);
    act(() => {
      vi.advanceTimersByTime(AFTER_GLIDE_MS);
    });
    expect(onSettle).toHaveBeenCalledExactlyOnceWith(2);
  });

  // The hooks wait for the glide by reading its time from the CSS (lib/css-time). It is worked out
  // from the theme's, so it must be registered as a time: unregistered, the browser hands back the
  // sum itself, which is no time, and nothing would be waited for.
  it("registers --card-stack-slot-duration as a time, and sets it", () => {
    const css = readFileSync(join(import.meta.dirname, "card-stack.css"), "utf8");
    const property = "--card-stack-slot-duration";

    expect(css).toMatch(new RegExp(`@property ${property} \\{\\s+syntax: "<time>";`));
    expect(css).toMatch(new RegExp(`^  ${property}: .*--airflib-duration-medium`, "m"));
  });

  it("has no accessibility violations, at rest and open", async () => {
    for (const open of [false, true]) {
      const { container, unmount } = render(<CardStack open={open} />);
      await expectNoA11yViolations(container);
      unmount();
    }
  });
});
