import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";

import { SearchScreen, type SearchScreenPlace } from ".";

const LISBON: SearchScreenPlace = {
  id: "lisbon",
  name: "Lisbon",
  country: "Portugal",
  badge: "12 options",
};
const PORTO: SearchScreenPlace = { id: "porto", name: "Porto", country: "Portugal" };
const PLACES = [LISBON, PORTO];
const search = (query: string) =>
  PLACES.filter((place) => place.name.toLowerCase().includes(query.toLowerCase()));

async function typeAndWait(field: string, text: string) {
  fireEvent.change(screen.getByRole("textbox", { name: field }), {
    target: { value: text },
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });
}

describe("SearchScreen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props", () => {
    const { container } = render(<SearchScreen />);

    expect(container.firstElementChild).toHaveClass("search-screen");
  });

  it("takes one field alone when it searches one place", () => {
    render(<SearchScreen fieldCount="one" fields={[{ id: "city", label: "City" }]} />);

    const [only, folded] = screen.getAllByRole("textbox");
    expect(only).toHaveAccessibleName("Search");
    expect(folded?.closest("[inert]")).not.toBeNull();
  });

  it("covers the window by default, or its container when asked", () => {
    const { rerender } = render(<SearchScreen data-testid="root" />);
    expect(screen.getByTestId("root")).toHaveAttribute("data-cover", "viewport");

    rerender(<SearchScreen data-testid="root" cover="container" />);
    expect(screen.getByTestId("root")).toHaveAttribute("data-cover", "container");
  });

  it("merges className and forwards other props to the root", () => {
    render(<SearchScreen className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("search-screen", "custom");
  });

  it("shows recents and suggestions before typing", () => {
    render(<SearchScreen recent={[LISBON]} suggested={[PORTO]} />);

    expect(screen.getByRole("region", { name: "Recent searches" })).toHaveTextContent(
      "Lisbon",
    );
    expect(screen.getByRole("region", { name: "Suggested" })).toHaveTextContent("Porto");
  });

  it("searches once per query even when its search is passed inline", async () => {
    const calls = vi.fn(search);
    const { rerender } = render(
      <SearchScreen search={(query) => calls(query)} sound={false} />,
    );
    await typeAndWait("Where from", "lis");
    rerender(<SearchScreen search={(query) => calls(query)} sound={false} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(calls).toHaveBeenCalledTimes(1);
  });

  it("searches as you type, then picks and moves to the second field", async () => {
    const onSelect = vi.fn();
    const onFieldChange = vi.fn();
    render(
      <SearchScreen
        search={search}
        sound={false}
        onSelect={onSelect}
        onFieldChange={onFieldChange}
      />,
    );

    await typeAndWait("Where from", "lis");
    fireEvent.click(screen.getByRole("button", { name: /Lisbon/ }));

    expect(onSelect).toHaveBeenCalledWith("from", LISBON);
    expect(onFieldChange).toHaveBeenCalledWith("to");
  });

  it("offers a way out when nothing is found", async () => {
    const onInspire = vi.fn();
    render(
      <SearchScreen
        search={search}
        sound={false}
        defaultField="to"
        onInspire={onInspire}
      />,
    );

    await typeAndWait("Where to", "zzz");
    expect(screen.getByText("Nothing found")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Inspire me" }));

    expect(onInspire).toHaveBeenCalled();
  });

  it("takes its typed text from the app, and reports each edit", async () => {
    const onQueryChange = vi.fn();
    render(
      <SearchScreen
        search={search}
        sound={false}
        query="zzz"
        onQueryChange={onQueryChange}
      />,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(screen.getByRole("textbox", { name: "Where from" })).toHaveValue("zzz");
    expect(screen.getByText("Nothing found")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Where from" }), {
      target: { value: "lis" },
    });
    expect(onQueryChange).toHaveBeenCalledWith("lis");
    // Controlled: the text stays what the app says until it says otherwise.
    expect(screen.getByRole("textbox", { name: "Where from" })).toHaveValue("zzz");
  });

  it("offers where you are when nothing is found on the first field, back at the start list", async () => {
    const onLocate = vi.fn();
    render(<SearchScreen search={search} sound={false} onLocate={onLocate} />);

    await typeAndWait("Where from", "zzz");
    fireEvent.click(screen.getByRole("button", { name: "Current location" }));

    expect(onLocate).toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Where from" })).toHaveValue("");
    // It shrinks away over the start list, out of reach, and then it is gone.
    const leaving = screen.getByText("Nothing found").closest(".search-screen__list");
    expect(leaving).toHaveAttribute("data-leaving");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.queryByText("Nothing found")).not.toBeInTheDocument();
  });

  it("says it is offline when the search says so, though the browser thinks it is online", async () => {
    const offline = vi
      .fn<(query: string) => Promise<readonly SearchScreenPlace[]>>()
      .mockRejectedValue(
        Object.assign(new Error("no network"), { name: "OfflineError" }),
      );
    render(<SearchScreen search={offline} sound={false} />);

    await typeAndWait("Where from", "lis");

    expect(screen.getByRole("status")).toHaveTextContent("You're offline");
  });

  it('says it could not search, never "nothing found", and searches again on Try again', async () => {
    const failing = vi
      .fn<(query: string) => Promise<readonly SearchScreenPlace[]>>()
      .mockRejectedValueOnce(new Error("500"))
      .mockResolvedValueOnce([LISBON]);
    render(<SearchScreen search={failing} sound={false} />);

    await typeAndWait("Where from", "lis");
    expect(screen.getByRole("status")).toHaveTextContent("Couldn't search");
    expect(screen.queryByText("Nothing found")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(failing).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: /Lisbon/ })).toBeInTheDocument();
  });

  it("says it is offline, and searches again by itself once back online", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const spy = vi.fn(search);
    render(<SearchScreen search={spy} sound={false} />);

    await typeAndWait("Where from", "lis");
    expect(screen.getByRole("status")).toHaveTextContent("You're offline");
    expect(spy).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(spy).toHaveBeenCalledWith("lis");
    expect(screen.getByRole("button", { name: /Lisbon/ })).toBeInTheDocument();
    online.mockRestore();
  });

  it("moves on to the field still empty, and closes once both are filled", () => {
    const onOpenChange = vi.fn();
    const onFieldChange = vi.fn();
    const empty = [
      { id: "from", label: "Where from" },
      { id: "to", label: "Where to" },
    ] as const;
    const { rerender } = render(
      <SearchScreen
        fields={empty}
        defaultField="to"
        sound={false}
        suggested={[PORTO]}
        recent={[]}
        onOpenChange={onOpenChange}
        onFieldChange={onFieldChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Porto/ }));
    expect(onFieldChange).toHaveBeenCalledWith("from");
    expect(onOpenChange).not.toHaveBeenCalled();

    const filled = [
      { id: "from", label: "Where from" },
      { id: "to", label: "Where to", value: "Porto" },
    ] as const;
    rerender(
      <SearchScreen
        fields={filled}
        field="from"
        sound={false}
        suggested={[LISBON]}
        recent={[]}
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Lisbon/ }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("on its own, with nothing handed back, moves on after the first pick and closes after the second", () => {
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    const { container } = render(
      <SearchScreen
        sound={false}
        suggested={[LISBON, PORTO]}
        recent={[]}
        onSelect={onSelect}
        onOpenChange={onOpenChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Lisbon/ }));
    fireEvent.click(screen.getByRole("button", { name: /Porto/ }));

    expect(onSelect.mock.calls).toEqual([
      ["from", LISBON],
      ["to", PORTO],
    ]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(container.firstElementChild).not.toHaveAttribute("data-open");
  });

  it("searches the other field once it is focused, and shows the place picked in each", () => {
    const onFieldChange = vi.fn();
    const fields = [
      { id: "from", label: "Where from", value: "Amsterdam" },
      { id: "to", label: "Where to" },
    ] as const;
    render(<SearchScreen fields={fields} sound={false} onFieldChange={onFieldChange} />);

    expect(screen.getByRole("textbox", { name: "Where from" })).toHaveValue("Amsterdam");
    fireEvent.focus(screen.getByRole("textbox", { name: "Where to" }));

    expect(onFieldChange).toHaveBeenCalledWith("to");
  });

  it("closes from the back chevron when fullscreen; as a sheet it has none", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <SearchScreen presentation="sheet" sound={false} onOpenChange={onOpenChange} />,
    );
    // Out of the way while not the way out: inert, so neither focus nor assistive tech reaches it.
    expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute("inert");
    rerender(
      <SearchScreen
        presentation="fullscreen"
        sound={false}
        onOpenChange={onOpenChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("paints by its tone, not the page theme", () => {
    render(<SearchScreen tone="dark" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveAttribute("data-tone", "dark");
  });

  it("speaks the words it is given, and keeps the rest", () => {
    render(
      <SearchScreen
        labels={{ search: "Buscar", recent: "Recientes" }}
        fieldCount="one"
      />,
    );

    expect(screen.getByRole("textbox", { name: "Buscar" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Recientes" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Suggested" })).toBeInTheDocument();
  });

  it("shows every row as a stand-in while loading", () => {
    const { container } = render(
      <SearchScreen loading recent={[LISBON]} suggested={[PORTO]} />,
    );

    expect(container.querySelectorAll(".search-screen__skeleton")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /Lisbon/ })).not.toBeInTheDocument();
  });

  it("searches one place with a single field, and a pick closes it", () => {
    const onOpenChange = vi.fn();
    render(
      <SearchScreen
        fieldCount="one"
        sound={false}
        suggested={[PORTO]}
        recent={[]}
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByRole("textbox", { name: "Search" })).toBeInTheDocument();
    // The second field folds away with its whole row, out of reach of focus and assistive tech.
    expect(
      screen
        .getByRole("textbox", { name: "Where to" })
        .closest(".search-screen__field-row"),
    ).toHaveAttribute("inert");
    fireEvent.click(screen.getByRole("button", { name: /Porto/ }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows a picked place as text you can delete, which drops the place", () => {
    const onFieldClear = vi.fn();
    const fields = [
      { id: "from", label: "Where from", value: "Amsterdam" },
      { id: "to", label: "Where to" },
    ] as const;
    render(<SearchScreen fields={fields} sound={false} onFieldClear={onFieldClear} />);
    const from = screen.getByRole("textbox", { name: "Where from" });
    expect(from).toHaveValue("Amsterdam");

    fireEvent.change(from, { target: { value: "Amster" } });
    expect(onFieldClear).not.toHaveBeenCalled();
    fireEvent.change(from, { target: { value: "" } });

    expect(onFieldClear).toHaveBeenCalledWith("from");
    expect(from).toHaveValue("");
  });

  it("closes fullscreen from a round close button when asked to", () => {
    const onOpenChange = vi.fn();
    render(
      <SearchScreen
        presentation="fullscreen"
        fieldCount="one"
        dismiss="close"
        sound={false}
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute("inert");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("empties a field that holds words from the cross, and closes an empty one", () => {
    const onOpenChange = vi.fn();
    const onFieldClear = vi.fn();
    render(
      <SearchScreen
        presentation="fullscreen"
        fieldCount="one"
        dismiss="close"
        fields={[{ id: "place", label: "Place", value: "Rome" }]}
        sound={false}
        onOpenChange={onOpenChange}
        onFieldClear={onFieldClear}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByLabelText("Search")).toHaveValue("");
    expect(screen.getByLabelText("Search")).toHaveFocus();
    expect(onFieldClear).toHaveBeenCalledWith("place");
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps the back chevron with two fields, whatever the dismiss asked for", () => {
    render(<SearchScreen presentation="fullscreen" dismiss="close" sound={false} />);

    expect(screen.getByRole("button", { name: "Back" })).not.toHaveAttribute("inert");
    expect(screen.getByRole("button", { name: "Close" })).toHaveAttribute("inert");
  });

  it("hands its root to a ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(<SearchScreen ref={ref} data-testid="root" />);

    expect(ref.current).toBe(screen.getByTestId("root"));
  });

  it("closes on Escape and hands focus back to what opened it", () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <>
        <button type="button">Where to</button>
        <SearchScreen open={false} onOpenChange={onOpenChange} />
      </>,
    );
    const opener = screen.getByRole("button", { name: "Where to" });
    opener.focus();
    rerender(
      <>
        <button type="button">Where to</button>
        <SearchScreen open onOpenChange={onOpenChange} />
      </>,
    );
    expect(opener).not.toHaveFocus();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    rerender(
      <>
        <button type="button">Where to</button>
        <SearchScreen open={false} onOpenChange={onOpenChange} />
      </>,
    );
    expect(opener).toHaveFocus();
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { container } = render(<SearchScreen />);

    await expectNoA11yViolations(container);
  });

  it("cuts the bar's waist into its fields card, and none into one field or unless asked", () => {
    const depth = (container: HTMLElement) =>
      container
        .querySelector<HTMLElement>(".search-screen__bar")
        ?.style.getPropertyValue("--search-screen-waist-depth") ?? "";

    expect(depth(render(<SearchScreen sound={false} />).container)).toBe("");
    expect(depth(render(<SearchScreen waist sound={false} />).container)).not.toBe("");
    expect(
      depth(render(<SearchScreen waist fieldCount="one" sound={false} />).container),
    ).toBe("");
  });
});
