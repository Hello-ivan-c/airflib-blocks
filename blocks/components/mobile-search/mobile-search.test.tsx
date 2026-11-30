import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef, useState } from "react";

import { MobileSearch, type MobileSearchFields } from ".";

/** A customer's client component, written word for word as how-it-works hands a place back. */
function HandsBack({ value }: { value: string }) {
  const [fields, setFields] = useState<MobileSearchFields>([
    { id: "from", label: "Where from" },
    { id: "to", label: "Where to" },
  ]);
  const handBack = (id: string) => {
    setFields(fields.map((field) => (field.id === id ? { ...field, value } : field)));
  };
  return (
    <>
      <MobileSearch fields={fields} onFieldSelect={handBack} />
      <p>{fields.find((field) => field.id === "to")?.value}</p>
    </>
  );
}

function attachScrollTop(element: HTMLElement, initial = 0): void {
  let top = initial;
  Object.defineProperty(element, "scrollTop", {
    configurable: true,
    get: () => top,
    set: (value: number) => {
      top = value;
    },
  });
}

function mockMatchMedia(reduced: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("reduce"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function scrollTo(element: HTMLElement, top: number): void {
  element.scrollTop = top;
  fireEvent.scroll(element);
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MobileSearch", () => {
  it("renders open with no props", () => {
    render(<MobileSearch />);

    expect(screen.getByRole("search")).toHaveAttribute("data-state", "expanded");
    expect(screen.getByRole("button", { name: "Where from Amsterdam" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Where to" })).toBeVisible();
  });

  it("takes a place back as how-it-works writes it", () => {
    render(<HandsBack value="Lisbon" />);
    fireEvent.click(screen.getByRole("button", { name: "Where to" }));

    expect(screen.getByRole("button", { name: "Where to Lisbon" })).toBeInTheDocument();
  });

  it("shows the answer as text and an empty field as its label", () => {
    render(
      <MobileSearch
        fields={[
          { id: "a", label: "From", value: "Paris" },
          { id: "b", label: "To", hints: ["Rome"] },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: "From Paris" })).toHaveTextContent("Paris");
    expect(screen.getByRole("button", { name: "To" })).toHaveTextContent("To");
    expect(screen.getByRole("button", { name: "Paris — To" })).toBeInTheDocument();
  });

  describe("dynamicText", () => {
    const fields = [
      { id: "a", label: "From", value: "Paris" },
      { id: "b", label: "To", hints: ["Rome", "Oslo"] },
    ] as const;

    it("types no hint when switched off", () => {
      render(<MobileSearch fields={fields} dynamicText={false} />);

      expect(screen.getByRole("button", { name: "To" })).not.toHaveTextContent("Rome");
    });

    it("types the first hint after the label as time passes", () => {
      vi.useFakeTimers();
      mockMatchMedia(false);
      render(<MobileSearch fields={fields} dynamicText />);
      // Each tick re-arms the next timer after a render, so step one tick at a time.
      for (let tick = 0; tick < 12; tick += 1) {
        act(() => {
          vi.advanceTimersByTime(100);
        });
      }

      expect(screen.getByRole("button", { name: "To" })).toHaveTextContent("To – Rome");
    });

    it("shows the first hint whole, still, under reduced motion", () => {
      mockMatchMedia(true);
      render(<MobileSearch fields={fields} dynamicText />);

      expect(screen.getByRole("button", { name: "To" })).toHaveTextContent("To – Rome");
    });
  });

  it("merges className and forwards other props to the root", () => {
    render(<MobileSearch className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("mobile-search", "custom");
  });

  it("exposes tone as data-tone without following the page theme", () => {
    render(<MobileSearch tone="dark" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveAttribute("data-tone", "dark");
  });

  it("exposes radius and waist size as custom properties", () => {
    render(<MobileSearch radius={12} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root.style.getPropertyValue("--mobile-search-radius")).toBe("12px");
    expect(root.style.getPropertyValue("--mobile-search-radius-right")).toBe("12px");
    expect(root.style.getPropertyValue("--mobile-search-notch")).toBe("14.4px");
  });

  it("cuts for the height it has: past its room each half is a pill, never a point", () => {
    render(<MobileSearch radius={40} style={{ height: 113 }} data-testid="root" />);

    const root = screen.getByTestId("root");
    const right = parseFloat(root.style.getPropertyValue("--mobile-search-radius-right"));
    // A pill of a half: a corner, and half a notch (1.2 of it) make 113 / 2.
    expect(right).toBeCloseTo(113 / 2 / 2.2, 6);
    expect(parseFloat(root.style.getPropertyValue("--mobile-search-notch"))).toBeCloseTo(
      right * 1.2,
      6,
    );
  });

  it("keeps waist at the 8px shape when plate radius is smaller", () => {
    render(<MobileSearch radius={4} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root.style.getPropertyValue("--mobile-search-radius")).toBe("4px");
    expect(root.style.getPropertyValue("--mobile-search-radius-right")).toBe("4px");
    expect(root.style.getPropertyValue("--mobile-search-notch")).toBe("9.6px");
  });

  it("reports the pressed row", () => {
    const onFieldSelect = vi.fn();
    render(<MobileSearch onFieldSelect={onFieldSelect} />);

    fireEvent.click(screen.getByRole("button", { name: "Where to" }));

    expect(onFieldSelect).toHaveBeenCalledWith("to");
  });

  it("makes only the visible layer reachable", () => {
    const open = render(<MobileSearch />);
    const rows = screen
      .getByRole("button", { name: "Where from Amsterdam" })
      .closest("ul");
    const pill = screen.getByRole("button", { name: "Amsterdam — Where to" });
    expect(rows).not.toHaveAttribute("inert");
    expect(pill).toHaveAttribute("inert");
    open.unmount();

    render(<MobileSearch defaultState="folded" />);
    const foldedRows = screen
      .getByRole("button", { name: "Where from Amsterdam" })
      .closest("ul");
    expect(foldedRows).toHaveAttribute("inert");
    expect(
      screen.getByRole("button", { name: "Amsterdam — Where to" }),
    ).not.toHaveAttribute("inert");
  });

  it("reports a folded pill press without reopening", () => {
    const onSummaryPress = vi.fn();
    render(<MobileSearch defaultState="folded" onSummaryPress={onSummaryPress} />);

    fireEvent.click(screen.getByRole("button", { name: "Amsterdam — Where to" }));

    expect(onSummaryPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("search")).toHaveAttribute("data-state", "folded");
  });

  it("exposes physics and fold on the root", () => {
    const { rerender } = render(<MobileSearch data-testid="root" />);
    expect(screen.getByTestId("root")).toHaveAttribute("data-physics", "on");
    expect(screen.getByTestId("root")).toHaveAttribute("data-fold", "left");

    rerender(<MobileSearch physics={false} fold="center" data-testid="root" />);
    const root = screen.getByTestId("root");
    expect(root).toHaveAttribute("data-physics", "off");
    expect(root).toHaveAttribute("data-fold", "center");
    /* Center fold keeps the same trailing waist / radius as left. */
    expect(root.style.getPropertyValue("--mobile-search-radius-right")).toBe("24px");
  });

  it("scrubs fold progress with scroll over foldAt", () => {
    const scroller = document.createElement("div");
    attachScrollTop(scroller);
    document.body.append(scroller);
    render(
      <MobileSearch
        scrollTarget={{ current: scroller }}
        foldAt={40}
        data-testid="root"
      />,
    );
    const root = screen.getByTestId("root");

    scrollTo(scroller, 0);
    expect(root).toHaveAttribute("data-state", "expanded");
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("0");

    scrollTo(scroller, 20);
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("0.5");
    expect(scroller.style.getPropertyValue("--mobile-search-fold-gap")).toBe("20px");
    // Hysteresis: still expanded at ½; folds once past enter band.
    expect(root).toHaveAttribute("data-state", "expanded");

    scrollTo(scroller, 22);
    expect(root).toHaveAttribute("data-state", "folded");

    scrollTo(scroller, 40);
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("1");
    expect(scroller.style.getPropertyValue("--mobile-search-fold-gap")).toBe("40px");

    // Scrollbar back to top fully reopens the search.
    scrollTo(scroller, 10);
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("0.25");
    expect(root).toHaveAttribute("data-state", "expanded");
    scroller.remove();
  });

  it("stays open as the page scrolls when it does not fold on scroll", () => {
    const scroller = document.createElement("div");
    attachScrollTop(scroller);
    document.body.append(scroller);
    render(
      <MobileSearch
        scrollTarget={{ current: scroller }}
        foldAt={40}
        foldOnScroll={false}
        data-testid="root"
      />,
    );
    const root = screen.getByTestId("root");

    scrollTo(scroller, 40);
    expect(root).toHaveAttribute("data-state", "expanded");
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("0");
    scroller.remove();
  });

  it("takes the page's place back when it is let go, held open while the page scrolled", () => {
    const scroller = document.createElement("div");
    attachScrollTop(scroller);
    document.body.append(scroller);
    const bar = (foldOnScroll: boolean) => (
      <MobileSearch
        scrollTarget={{ current: scroller }}
        foldAt={40}
        foldOnScroll={foldOnScroll}
        data-testid="root"
      />
    );
    const { rerender } = render(bar(true));
    const root = screen.getByTestId("root");
    scrollTo(scroller, 40);

    rerender(bar(false));
    expect(root).toHaveAttribute("data-state", "expanded");
    rerender(bar(true));
    expect(root).toHaveAttribute("data-state", "folded");
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("1");

    rerender(bar(false));
    scrollTo(scroller, 0);
    rerender(bar(true));
    expect(root).toHaveAttribute("data-state", "expanded");
    expect(root.style.getPropertyValue("--mobile-search-progress")).toBe("0");
    scroller.remove();
  });

  it("leaves the radius to the token when the prop is not given, and cuts the waist for it", () => {
    render(
      <MobileSearch data-testid="root" style={{ "--mobile-search-radius": "12px" }} />,
    );

    const root = screen.getByTestId("root");
    expect(root.style.getPropertyValue("--mobile-search-radius")).toBe("12px");
    expect(root.style.getPropertyValue("--mobile-search-notch")).toBe("14.4px");
  });

  it("draws a plain rounded card without a waist", () => {
    render(<MobileSearch radius={12} waist={false} data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root.style.getPropertyValue("--mobile-search-radius-right")).toBe("12px");
    expect(root.style.getPropertyValue("--mobile-search-notch")).toBe("0px");
    expect(root.style.getPropertyValue("--mobile-search-notch")).toBe("0px");
  });

  it("is one line when asked: one row, no waist, a summary of it alone", () => {
    render(<MobileSearch fieldCount="one" data-testid="root" />);

    const root = screen.getByTestId("root");
    expect(root).toHaveAttribute("data-lines", "one");
    expect(root.style.getPropertyValue("--mobile-search-notch")).toBe("0px");
    expect(screen.getAllByRole("button", { name: "Search" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Where to" })).not.toBeInTheDocument();
  });

  it("folds the second of two fields away, out of reach, as one line takes over", () => {
    const { rerender } = render(<MobileSearch />);
    const second = screen.getByRole("button", { name: "Where to" }).closest("li");
    expect(second).not.toHaveAttribute("inert");

    rerender(
      <MobileSearch
        fieldCount="one"
        fields={[
          { id: "from", label: "Where from" },
          { id: "to", label: "Where to" },
        ]}
      />,
    );
    expect(second).toHaveAttribute("inert");
  });

  it("never folds as one line, whatever the state says", () => {
    render(<MobileSearch fieldCount="one" state="folded" />);

    expect(screen.getByRole("search")).toHaveAttribute("data-state", "expanded");
  });

  it("hands its root to a ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(<MobileSearch ref={ref} data-testid="root" />);

    expect(ref.current).toBe(screen.getByTestId("root"));
  });

  it("has no accessibility violations open or folded", async () => {
    const open = render(<MobileSearch />);
    await expectNoA11yViolations(open.container);
    open.unmount();

    const folded = render(<MobileSearch defaultState="folded" />);
    await expectNoA11yViolations(folded.container);
  });
});
