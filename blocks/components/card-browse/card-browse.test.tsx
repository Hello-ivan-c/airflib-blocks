import { expectNoA11yViolations } from "@airflib/test-utils";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";

import { CardBrowse } from ".";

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

const FRONT = ".card-browse-stack__card[data-active]";
const STACK = ".card-browse-stack";
const ROW = ".card-browse-row";
const TRACK = ".card-browse-row__track";

describe("CardBrowse", () => {
  it("renders with no props: a deck, and its row folded away", () => {
    const { container } = render(<CardBrowse />);

    expect(container.firstElementChild).toHaveClass("card-browse");
    expect(find(container, STACK)).not.toHaveAttribute("data-open");
    expect(find(container, ROW)).not.toHaveAttribute("data-open");
  });

  it("merges className, forwards props, and sets the radius and gap it is given", () => {
    render(<CardBrowse className="custom" radius={20} gap={8} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root).toHaveClass("card-browse", "custom");
    expect(root.style.getPropertyValue("--card-browse-radius")).toBe("20px");
    expect(root.style.getPropertyValue("--card-browse-gap")).toBe("8px");
  });

  it("opens the front card into its row, moves through it, and folds back", () => {
    reduceMotion();
    const onOpenChange = vi.fn();
    const onSlideChange = vi.fn();
    const { container } = render(
      <CardBrowse
        defaultValue={1}
        onOpenChange={onOpenChange}
        onSlideChange={onSlideChange}
        sound={false}
      />,
    );

    tap(find(container, FRONT));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(find(container, STACK)).toHaveAttribute("data-open");
    expect(find(container, ROW)).toHaveAttribute("data-open");

    const track = find(container, TRACK);
    expect(track).toHaveAttribute("aria-label", "Kyoto temple loop");
    fireEvent.keyDown(track, { key: "ArrowRight" });
    expect(onSlideChange).toHaveBeenLastCalledWith(1);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(onSlideChange).toHaveBeenLastCalledWith(0);
    expect(find(container, STACK)).not.toHaveAttribute("data-open");
  });

  it("holds its stories still under reduced motion, and still turns them at a tap", () => {
    reduceMotion();
    HTMLImageElement.prototype.decode = vi.fn().mockResolvedValue(undefined);
    const trip = {
      id: "lisbon",
      title: "Lisbon",
      description: "Trams and tiles",
      image: "lisbon.jpg",
      stories: ["tram.jpg"],
    };
    const { container } = render(
      <CardBrowse expand="always" items={[trip]} sound={false} />,
    );
    const card = find(container, ".card-browse-row__segments").parentElement;
    if (!card) throw new Error("no card");
    const states = () =>
      Array.from(card.querySelectorAll(".card-browse-row__segment"), (segment) =>
        segment.getAttribute("data-state"),
      );

    // No segment fills by itself, so nothing ever moves the stories on.
    expect(container.querySelector(".card-browse-row__segment-fill[style]")).toBeNull();
    expect(
      card.querySelector(".card-browse-row__segment-fill[data-still]"),
    ).not.toBeNull();
    expect(states()).toEqual(["now", "next"]);

    fireEvent.click(find(card, '.card-browse-row__story-edge[data-side="on"]'));

    expect(states()).toEqual(["done", "now"]);
  });

  it("tells which card of the open row had its button pressed", () => {
    reduceMotion();
    const onSelect = vi.fn();
    render(
      <CardBrowse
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

  it("always: stands open in the server's markup, before anything runs", () => {
    expect(renderToString(<CardBrowse expand="always" />)).toContain('data-open=""');
  });

  it("always: stands open as a row of the items, from the front one, with no Close", () => {
    reduceMotion();
    const { container } = render(
      <CardBrowse expand="always" defaultValue={1} sound={false} />,
    );

    expect(find(container, ROW)).toHaveAttribute("data-open");
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    expect(container.querySelectorAll(".card-browse-row__card")).toHaveLength(3);
    expect(find(container, TRACK)).toHaveAttribute("aria-label", "Kyoto temple loop");
    expect(container.querySelectorAll(".card-browse-stack__card")).toHaveLength(1);
  });

  it("always: leaves Escape to the page", () => {
    reduceMotion();
    const heard = vi.fn();
    document.addEventListener("keydown", heard);
    const { container } = render(<CardBrowse expand="always" sound={false} />);

    fireEvent.keyDown(find(container, TRACK), { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", heard);
  });

  it("never: stays a deck, draws no row, and tells you of a tap", () => {
    reduceMotion();
    const onOpen = vi.fn();
    const onOpenChange = vi.fn();
    const { container } = render(
      <CardBrowse
        expand="never"
        open
        onOpen={onOpen}
        onOpenChange={onOpenChange}
        sound={false}
      />,
    );

    expect(container.querySelectorAll(".card-browse-row__card")).toHaveLength(0);
    tap(find(container, FRONT));
    expect(onOpen).toHaveBeenCalledWith(0);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(find(container, ROW)).not.toHaveAttribute("data-open");
  });

  it("follows a change of expand both ways", () => {
    reduceMotion();
    const { container, rerender } = render(<CardBrowse expand="never" sound={false} />);

    rerender(<CardBrowse expand="always" sound={false} />);
    expect(find(container, ROW)).toHaveAttribute("data-open");
    expect(container.querySelectorAll(".card-browse-row__card")).toHaveLength(3);

    rerender(<CardBrowse expand="never" sound={false} />);
    expect(find(container, ROW)).not.toHaveAttribute("data-open");
    expect(container.querySelectorAll(".card-browse-stack__card").length).toBeGreaterThan(
      1,
    );
    expect(container.querySelectorAll(".card-browse-row__card")).toHaveLength(0);
  });

  // The fold's scale is read from the CSS by name (lib/open-from): missing, it is silently 1 and
  // the cards fold at full size, out past the card they fold under.
  it.each(["card-width", "card-height"])(
    "declares the row's %s the fold reads",
    (size) => {
      const css = readFileSync(join(import.meta.dirname, "parts", "row.css"), "utf8");

      expect(css).toMatch(new RegExp(`^  --card-browse-row-${size}:`, "m"));
    },
  );

  it("has no accessibility violations, in each mode", async () => {
    for (const expand of ["tap", "always", "never"] as const) {
      const { container, unmount } = render(<CardBrowse expand={expand} />);
      await expectNoA11yViolations(container);
      unmount();
    }
  });
});
