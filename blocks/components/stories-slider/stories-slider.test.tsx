import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToString } from "react-dom/server";

import { StoriesSlider } from ".";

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

/** Reduced motion settles springs and glides at once, so the scenario can be asserted step by step. */
function reduceMotion(): void {
  setReducedMotion(true);
}

function find(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`${selector} missing`);
  return element;
}

/** A row glide five times our own, as a page with a slow theme would have it. */
const SLOW_GLIDE = "1.8s";
const SLOW_GLIDE_MS = 1800;
/** Past the little the row is held after its glide. */
const AFTER_GLIDE_MS = 200;
const ROW = ".stories-slider";
const TRACK = ".stories-slider__track";
const LISBON = {
  id: "lisbon",
  title: "Lisbon",
  description: "Trams and tiles",
  image: "lisbon.jpg",
};

describe("StoriesSlider", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props: a row of the sample cards, standing open", () => {
    reduceMotion();
    const { container } = render(<StoriesSlider />);

    expect(container.firstElementChild).toHaveClass("stories-slider");
    expect(find(container, ROW)).toHaveAttribute("data-open");
    expect(container.querySelectorAll(".stories-slider__card")).toHaveLength(3);
    expect(find(container, TRACK)).toHaveAttribute("aria-label", "Lisbon golden hour");
  });

  it("stands open in the server's markup, before anything runs", () => {
    expect(renderToString(<StoriesSlider />)).toContain('data-open=""');
  });

  it("merges className, forwards props, and sets the radius and gap it is given", () => {
    render(<StoriesSlider className="custom" radius={20} gap={8} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root).toHaveClass("stories-slider", "custom");
    expect(root.style.getPropertyValue("--stories-slider-radius")).toBe("20px");
    expect(root.style.getPropertyValue("--stories-slider-gap")).toBe("8px");
  });

  it("stops the photos' trail when parallax is off", () => {
    render(<StoriesSlider parallax={false} data-testid="root" />);

    expect(
      screen.getByTestId("root").style.getPropertyValue("--stories-slider-parallax"),
    ).toBe("0px");
  });

  it("moves through its cards with the arrows, Home and End", () => {
    reduceMotion();
    const onValueChange = vi.fn();
    const { container } = render(
      <StoriesSlider onValueChange={onValueChange} sound={false} />,
    );
    const track = find(container, TRACK);

    fireEvent.keyDown(track, { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(track, { key: "End" });
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    expect(track).toHaveAttribute("aria-label", "Bergen fjord day");
  });

  it("without onClose, has no Close and leaves Escape to the page", () => {
    reduceMotion();
    const heard = vi.fn();
    document.addEventListener("keydown", heard);
    const { container } = render(<StoriesSlider sound={false} />);

    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    fireEvent.keyDown(find(container, TRACK), { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", heard);
  });

  it("gives every card a cross with onClose, and only the middle one within reach", () => {
    reduceMotion();
    const onClose = vi.fn();
    const { container } = render(
      <StoriesSlider defaultValue={1} onClose={onClose} sound={false} />,
    );

    const crosses = Array.from(container.querySelectorAll(".stories-slider__close"));
    const withinReach = crosses.filter((cross) => !cross.closest("[inert]"));
    expect(crosses).toHaveLength(3);
    expect(withinReach).toHaveLength(1);
    expect(withinReach[0]?.closest(".stories-slider__slot")).toHaveAttribute(
      "data-current",
    );

    fireEvent.click(withinReach[0] ?? document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("tells which card had its button pressed", () => {
    reduceMotion();
    const onSelect = vi.fn();
    render(
      <StoriesSlider
        defaultValue={2}
        onSelect={onSelect}
        buttonLabel="Book"
        sound={false}
      />,
    );

    const reachable = screen
      .getAllByRole("button", { name: "Book" })
      .find((button) => !button.closest("[inert]"));
    fireEvent.click(reachable ?? document.body);
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it("folds when open turns off, unfolds when it turns on, and says when each has landed", () => {
    reduceMotion();
    const onSettle = vi.fn();
    const { container, rerender } = render(
      <StoriesSlider open onSettle={onSettle} sound={false} />,
    );

    rerender(<StoriesSlider open={false} onSettle={onSettle} sound={false} />);
    expect(find(container, ROW)).not.toHaveAttribute("data-open");
    expect(onSettle).toHaveBeenLastCalledWith(false);

    rerender(<StoriesSlider open onSettle={onSettle} sound={false} />);
    expect(find(container, ROW)).toHaveAttribute("data-open");
    expect(onSettle).toHaveBeenLastCalledWith(true);
  });

  // The hand-over: folded, every card rests in the pose of the element it opens out of.
  it("unfolds out of the element it is given, read as the unfold starts", () => {
    reduceMotion();
    const from = document.createElement("div");
    document.body.append(from);
    Object.defineProperties(from, {
      offsetParent: { get: () => document.body },
      offsetWidth: { get: () => 238 },
      offsetHeight: { get: () => 264 },
    });
    const ref = { current: from };
    const { container, rerender } = render(
      <StoriesSlider open={false} from={ref} sound={false} />,
    );
    const row = find(container, ROW);

    expect(row.style.getPropertyValue("--stories-slider-from-width")).toBe("238px");
    rerender(<StoriesSlider open from={ref} sound={false} />);
    expect(row.style.getPropertyValue("--stories-slider-from-height")).toBe("264px");
    expect(row).toHaveAttribute("data-open");
    from.remove();
  });

  // jsdom works out no `calc()` and runs no transition: this proves that the row waits for the
  // time its styles hold, given as a browser computes it. That a longer --airflib-duration-medium
  // becomes that time, and that the glide then plays whole, is measured in a browser.
  it("counts the row as gliding for as long as its own CSS says, however long", () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    const { container, rerender } = render(<StoriesSlider open={false} sound={false} />);
    const row = find(container, ROW);
    // Where stories-slider.css sets it; jsdom hands a custom property down to no child.
    row.style.setProperty("--stories-slider-duration", SLOW_GLIDE);

    rerender(<StoriesSlider open sound={false} />);
    expect(row).toHaveAttribute("data-morphing");

    act(() => {
      vi.advanceTimersByTime(SLOW_GLIDE_MS - 1);
    });
    expect(row).toHaveAttribute("data-morphing");

    act(() => {
      vi.advanceTimersByTime(AFTER_GLIDE_MS);
    });
    expect(row).not.toHaveAttribute("data-morphing");
  });

  it("holds its stories still under reduced motion, and still turns them at a tap", () => {
    reduceMotion();
    HTMLImageElement.prototype.decode = vi.fn().mockResolvedValue(undefined);
    const trip = { ...LISBON, stories: ["tram.jpg"] };
    const { container } = render(<StoriesSlider items={[trip]} sound={false} />);
    const card = find(container, ".stories-slider__segments").parentElement;
    if (!card) throw new Error("no card");
    const states = () =>
      Array.from(card.querySelectorAll(".stories-slider__segment"), (segment) =>
        segment.getAttribute("data-state"),
      );

    // No segment fills by itself, so nothing ever moves the stories on.
    expect(container.querySelector(".stories-slider__segment-fill[style]")).toBeNull();
    expect(
      card.querySelector(".stories-slider__segment-fill[data-still]"),
    ).not.toBeNull();
    expect(states()).toEqual(["now", "next"]);

    fireEvent.click(find(card, '.stories-slider__story-edge[data-side="on"]'));

    expect(states()).toEqual(["done", "now"]);
  });

  it("turned by a tap, opens the next photo over the card from the tapped side", () => {
    setReducedMotion(false);
    HTMLImageElement.prototype.decode = vi.fn().mockResolvedValue(undefined);
    const trip = { ...LISBON, stories: ["tram.jpg", "tiles.jpg"] };
    const { container } = render(<StoriesSlider items={[trip]} sound={false} />);
    const edge = find(container, '.stories-slider__story-edge[data-side="on"]');
    const peeked = () => find(edge, ".stories-slider__story-peek");

    // Each edge holds the photo a tap there turns to.
    expect(peeked().style.backgroundImage).toContain("tram.jpg");
    expect(peeked()).not.toHaveAttribute("data-opening");

    fireEvent.click(edge);
    // That photo opens over the card; the photos beneath wait under it.
    expect(peeked()).toHaveAttribute("data-opening");
    expect(peeked().style.backgroundImage).toContain("tram.jpg");
    expect(find(container, ".stories-slider__story")).toHaveAttribute("data-curtain");

    fireEvent.animationEnd(peeked());
    // Opened, it leaves the edge to the photo after it.
    expect(peeked()).not.toHaveAttribute("data-opening");
    expect(peeked().style.backgroundImage).toContain("tiles.jpg");
    expect(find(container, ".stories-slider__story")).not.toHaveAttribute("data-curtain");
  });

  // The fold's scale is read from the CSS by name (lib/open-from): missing, it is silently 1 and
  // the cards fold at full size, out past the element they fold into.
  it.each(["card-width", "card-height"])("declares the %s the fold reads", (size) => {
    const css = readFileSync(join(import.meta.dirname, "stories-slider.css"), "utf8");

    expect(css).toMatch(new RegExp(`^  --stories-slider-${size}:`, "m"));
  });

  // The row's hook waits for its glide by reading the time from the CSS (lib/css-time). It is
  // worked out from the theme's, so it must be registered as a time: unregistered, the browser
  // hands back the sum itself, which is no time, and nothing would be waited for.
  it("registers --stories-slider-duration as a time, and sets it", () => {
    const css = readFileSync(join(import.meta.dirname, "stories-slider.css"), "utf8");
    const property = "--stories-slider-duration";

    expect(css).toMatch(new RegExp(`@property ${property} \\{\\s+syntax: "<time>";`));
    expect(css).toMatch(new RegExp(`^  ${property}: .*--airflib-duration-medium`, "m"));
  });

  it("has no accessibility violations, open and with Close", async () => {
    for (const onClose of [undefined, () => undefined]) {
      const { container, unmount } = render(
        <StoriesSlider {...(onClose ? { onClose } : {})} />,
      );
      await expectNoA11yViolations(container);
      unmount();
    }
  });
});
