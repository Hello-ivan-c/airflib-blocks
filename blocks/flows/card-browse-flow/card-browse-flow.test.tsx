import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CardBrowseFlow, type CardBrowseFlowSliderProps } from ".";

const pointer = { pointerId: 1, isPrimary: true, clientY: 100 };

/** Reduced motion settles springs and glides at once, so the scenario can be asserted step by step. */
function reduceMotion(): void {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("prefers-reduced-motion"),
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

/** Past the little the deck waits after its cards' glide before it says a swipe has landed. */
const AFTER_GLIDE_MS = 200;
const FRONT = ".card-stack__card[data-active]";
const STACK = ".card-stack";
const ROW = ".stories-slider";
const TRACK = ".stories-slider__track";

/** The titles of the row's cards, folded or open: which front card's cards it holds. */
function rowTitles(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll(".stories-slider__title"),
    (title) => title.textContent,
  );
}

describe("CardBrowseFlow", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props: a deck, and its row folded away", () => {
    reduceMotion();
    const { container } = render(<CardBrowseFlow />);

    expect(container.firstElementChild).toHaveClass("card-browse-flow");
    expect(container.firstElementChild).toHaveAttribute("data-flow", "card-browse-flow");
    expect(find(container, STACK)).not.toHaveAttribute("data-open");
    expect(find(container, ROW)).not.toHaveAttribute("data-open");
  });

  it("with no cards draws an empty deck and a folded, empty row, and does not throw", () => {
    const { container } = render(<CardBrowseFlow items={[]} defaultOpen />);
    expect(container.querySelector("[data-flow='card-browse-flow']")).not.toBeNull();
    expect(screen.queryAllByRole("button", { name: /Select/ })).toHaveLength(0);
  });

  it("merges className, forwards props, and shares the radius through the token", () => {
    render(<CardBrowseFlow className="custom" radius={20} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root).toHaveClass("card-browse-flow", "custom");
    expect(root.style.getPropertyValue("--airflib-radius")).toBe("20px");
  });

  it("stops the photos' trail in both components when parallax is off", () => {
    render(<CardBrowseFlow parallax={false} data-testid="root" />);

    expect(
      screen.getByTestId("root").style.getPropertyValue("--card-browse-flow-parallax"),
    ).toBe("0px");
  });

  it("hands both components the flow's one card width", () => {
    reduceMotion();
    const { container } = render(<CardBrowseFlow />);

    expect(find(container, STACK).style.getPropertyValue("--card-stack-card-width")).toBe(
      "var(--card-browse-flow-card-width)",
    );
    expect(
      find(container, ROW).style.getPropertyValue("--stories-slider-card-width"),
    ).toBe("var(--card-browse-flow-card-width)");
  });

  it("opens the front card into its row, moves through it, and folds back", () => {
    reduceMotion();
    const onOpenChange = vi.fn();
    const onSlideChange = vi.fn();
    const onOpen = vi.fn();
    const { container } = render(
      <CardBrowseFlow
        defaultValue={1}
        onOpen={onOpen}
        onOpenChange={onOpenChange}
        onSlideChange={onSlideChange}
        sound={false}
      />,
    );

    tap(find(container, FRONT));
    expect(onOpen).toHaveBeenCalledWith(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(find(container, STACK)).toHaveAttribute("data-open");
    expect(find(container, ROW)).toHaveAttribute("data-open");

    const track = find(container, TRACK);
    expect(track).toHaveAttribute("aria-label", "Kyoto temple loop");
    fireEvent.keyDown(track, { key: "ArrowRight" });
    expect(onSlideChange).toHaveBeenLastCalledWith(1);

    // Every card carries a cross; the one in the middle is the one within reach.
    fireEvent.click(
      find(container, ".stories-slider__slot[data-current] .stories-slider__close"),
    );
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(onSlideChange).toHaveBeenLastCalledWith(0);
    expect(find(container, STACK)).not.toHaveAttribute("data-open");
  });

  it("opens each card into itself and its slides, or into slideCount cards", () => {
    reduceMotion();
    const plain = [{ id: "one", title: "One", description: "First" }];
    const { container } = render(
      <CardBrowseFlow items={plain} slideCount={3} sound={false} />,
    );

    expect(rowTitles(container)).toEqual(["One", "One", "One"]);
    expect(
      container.querySelectorAll(".stories-slider__description")[1],
    ).toHaveTextContent("2 / 3");
  });

  it("tells which card of the open row had its button pressed", () => {
    reduceMotion();
    const onSelect = vi.fn();
    render(
      <CardBrowseFlow
        defaultValue={1}
        open
        sound={false}
        onSelect={onSelect}
        buttonLabel="Book"
      />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Book" })[0] ?? document.body);
    expect(onSelect).toHaveBeenCalledWith(1, 0);
  });

  it("folded, the row takes a new front card's cards only once the swipe has landed", () => {
    reduceMotion();
    vi.useFakeTimers();
    const { container } = render(<CardBrowseFlow sound={false} />);
    expect(rowTitles(container)[0]).toBe("Lisbon golden hour");

    fireEvent.keyDown(find(container, STACK), { key: "ArrowRight" });
    expect(find(container, FRONT)).toHaveAttribute("aria-label", "Kyoto temple loop");
    expect(rowTitles(container)[0]).toBe("Lisbon golden hour");

    act(() => {
      vi.advanceTimersByTime(AFTER_GLIDE_MS);
    });
    expect(rowTitles(container)[0]).toBe("Kyoto temple loop");
  });

  // The flow contract: any component can be replaced, and the scenario still runs.
  it("runs the scenario with a row of your own in the slot", () => {
    reduceMotion();
    let settle: (open: boolean) => void = () => undefined;
    function OwnRow({ items, open, onClose, onSettle }: CardBrowseFlowSliderProps) {
      useEffect(() => {
        settle = onSettle;
      }, [onSettle]);
      return open ? (
        <button type="button" onClick={onClose}>
          {`Close ${String(items.length)} cards of ${items[0]?.title ?? ""}`}
        </button>
      ) : null;
    }
    const onOpenChange = vi.fn();
    const { container } = render(
      <CardBrowseFlow
        slots={{ slider: OwnRow }}
        defaultValue={2}
        onOpenChange={onOpenChange}
        sound={false}
      />,
    );

    tap(find(container, FRONT));
    expect(screen.getByRole("button")).toHaveTextContent(
      "Close 5 cards of Bergen fjord day",
    );
    expect(find(container, STACK)).toHaveAttribute("data-front-hidden");
    act(() => {
      settle(true);
    });

    fireEvent.click(screen.getByRole("button"));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    // Folded, but not landed yet: the deck keeps its front card hidden until the row says so.
    expect(find(container, STACK)).toHaveAttribute("data-front-hidden");
    act(() => {
      settle(false);
    });
    expect(find(container, STACK)).not.toHaveAttribute("data-front-hidden");
  });

  it("has no accessibility violations, folded and open", async () => {
    for (const open of [false, true]) {
      const { container, unmount } = render(<CardBrowseFlow open={open} />);
      await expectNoA11yViolations(container);
      unmount();
    }
  });
});
