import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  MobileSearchFlow,
  type MobileSearchFlowInspireProps,
  type MobileSearchFlowLocateProps,
  type MobileSearchFlowScreenProps,
  type MobileSearchFlowSearchProps,
} from ".";

describe("MobileSearchFlow", () => {
  it("renders the search with no props", () => {
    const { container } = render(<MobileSearchFlow />);

    expect(container.firstElementChild).toHaveClass("mobile-search-flow");
    expect(screen.getByRole("search")).toBeInTheDocument();
  });

  it("merges className, forwards props, and shares the radius through the token", () => {
    render(<MobileSearchFlow className="custom" radius={20} data-testid="flow" />);

    const flow = screen.getByTestId("flow");
    expect(flow).toHaveClass("mobile-search-flow", "custom");
    expect(flow.style.getPropertyValue("--airflib-radius")).toBe("20px");
  });

  it("renders a search of your own in the slot, with the flow's settings", () => {
    function OwnSearch({ radius, fold }: MobileSearchFlowSearchProps) {
      return <div data-testid="own-search">{`${String(radius)} ${fold}`}</div>;
    }
    render(<MobileSearchFlow slots={{ search: OwnSearch }} radius={12} fold="left" />);

    expect(screen.getByTestId("own-search")).toHaveTextContent("12 left");
  });

  it("with one line hands every part one field, named by it, and a pick closes the screen", () => {
    const onOpenChange = vi.fn();
    function OwnScreen({
      open,
      field,
      fieldCount,
      labels,
      onSelect,
      onOpenChange: setOpen,
    }: MobileSearchFlowScreenProps) {
      return open ? (
        <button
          type="button"
          onClick={() => {
            onSelect(field, { id: "rome", name: "Rome" });
            setOpen(false);
          }}
        >{`${fieldCount} ${labels?.search ?? "no label"}`}</button>
      ) : null;
    }
    render(
      <MobileSearchFlow
        fieldCount="one"
        fields={[{ id: "q", label: "Find a stay" }]}
        onOpenChange={onOpenChange}
        slots={{ screen: OwnScreen }}
        sound={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Find a stay" }));
    fireEvent.click(screen.getByRole("button", { name: "one Find a stay" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole("button", { name: "Find a stay Rome" })).toBeInTheDocument();
  });

  it("in steps asks one field at a time, and keeps the first when the second is put away", () => {
    function OwnScreen({
      open,
      field,
      onSelect,
      onFieldChange,
      onOpenChange,
    }: MobileSearchFlowScreenProps) {
      return open ? (
        <>
          <button
            type="button"
            onClick={() => {
              onSelect(field, { id: "rome", name: "Rome" });
              onFieldChange("to");
            }}
          >{`pick for ${field}`}</button>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            put away
          </button>
        </>
      ) : null;
    }
    render(
      <MobileSearchFlow fieldCount="steps" slots={{ screen: OwnScreen }} sound={false} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Where from" }));
    fireEvent.click(screen.getByRole("button", { name: "pick for from" }));
    expect(screen.getByRole("button", { name: "pick for to" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "put away" }));
    expect(screen.getByRole("button", { name: "Where from Rome" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Where to" })).toBeInTheDocument();
  });

  it("opens the screen on the tapped field, and fills the field with the place picked", () => {
    const onPlaceChange = vi.fn();
    function OwnSearch({ onFieldSelect, fields }: MobileSearchFlowSearchProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onFieldSelect(fields[1]?.id ?? "none");
          }}
        >
          {fields[1]?.value ?? "empty"}
        </button>
      );
    }
    function OwnScreen({ open, field, onSelect }: MobileSearchFlowScreenProps) {
      return open ? (
        <button
          type="button"
          onClick={() => {
            onSelect(field, { id: "rome", name: "Rome" });
          }}
        >{`screen on ${field}`}</button>
      ) : null;
    }
    render(
      <MobileSearchFlow
        slots={{ search: OwnSearch, screen: OwnScreen }}
        onPlaceChange={onPlaceChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "empty" }));
    fireEvent.click(screen.getByRole("button", { name: "screen on to" }));

    expect(onPlaceChange).toHaveBeenCalledWith("to", "Rome");
    expect(screen.getByRole("button", { name: "Rome" })).toBeInTheDocument();
  });

  it("opens the screen over the viewport by default, or over the element given", () => {
    const { container, rerender } = render(<MobileSearchFlow open />);
    const layer = screen
      .getByRole("dialog")
      .closest<HTMLElement>(".mobile-search-flow__layer");
    expect(layer).toHaveAttribute("data-viewport");
    expect(layer?.parentElement).toBe(document.body);
    expect(container).not.toContainElement(layer);

    const root = document.createElement("div");
    document.body.append(root);
    rerender(<MobileSearchFlow open screenRoot={root} />);
    expect(root).toContainElement(screen.getByRole("dialog"));
    expect(root.firstElementChild).not.toHaveAttribute("data-viewport");
    root.remove();
  });

  it("dissolves the search before a fullscreen screen comes down in its place, never under a sheet", () => {
    function OwnSearch({ style }: MobileSearchFlowSearchProps) {
      return <div data-testid="own-search" style={style} />;
    }
    const { rerender } = render(
      <MobileSearchFlow slots={{ search: OwnSearch }} presentation="fullscreen" open />,
    );
    expect(screen.getByTestId("own-search")).toHaveStyle({ opacity: "0" });

    rerender(
      <MobileSearchFlow slots={{ search: OwnSearch }} presentation="sheet" open />,
    );
    expect(screen.getByTestId("own-search")).not.toHaveStyle({ opacity: "0" });

    rerender(
      <MobileSearchFlow
        slots={{ search: OwnSearch }}
        presentation="fullscreen"
        open={false}
      />,
    );
    expect(screen.getByTestId("own-search")).not.toHaveStyle({ opacity: "0" });
  });

  it("hands your own places to the screen and your own words to Inspire me", () => {
    const seen: Partial<MobileSearchFlowScreenProps>[] = [];
    function OwnScreen(props: MobileSearchFlowScreenProps) {
      seen.push(props);
      return null;
    }
    const search = () => [];
    const recent = [{ id: "oslo", name: "Oslo" }];
    render(
      <MobileSearchFlow
        slots={{ screen: OwnScreen }}
        search={search}
        recent={recent}
        suggested={[]}
      />,
    );

    expect(seen.at(-1)).toMatchObject({ search, recent, suggested: [] });
  });

  it("stops Inspire me when the screen is put away mid-roll", () => {
    const onPlaceChange = vi.fn();
    function OwnSearch({ onFieldSelect }: MobileSearchFlowSearchProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onFieldSelect("to");
          }}
        >
          open
        </button>
      );
    }
    function OwnScreen({
      open,
      onInspire,
      onOpenChange,
      inspire,
    }: MobileSearchFlowScreenProps) {
      return open ? (
        <div>
          <button type="button" onClick={onInspire}>
            inspire
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            close
          </button>
          {inspire}
        </div>
      ) : null;
    }
    function OwnReel({ onLand }: MobileSearchFlowInspireProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onLand("Oslo");
          }}
        >
          land
        </button>
      );
    }
    render(
      <MobileSearchFlow
        slots={{ search: OwnSearch, screen: OwnScreen, inspire: OwnReel }}
        onPlaceChange={onPlaceChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));
    fireEvent.click(screen.getByRole("button", { name: "inspire" }));
    fireEvent.click(screen.getByRole("button", { name: "close" }));
    fireEvent.click(screen.getByRole("button", { name: "open" }));

    expect(screen.queryByRole("button", { name: "land" })).not.toBeInTheDocument();
    expect(onPlaceChange).not.toHaveBeenCalled();
  });

  it("drops the hold of a place that landed once the visitor has moved on", () => {
    vi.useFakeTimers();
    function OwnSearch({ onFieldSelect }: MobileSearchFlowSearchProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onFieldSelect("to");
          }}
        >
          open
        </button>
      );
    }
    function OwnScreen({
      open,
      onInspire,
      onFieldChange,
      inspire,
    }: MobileSearchFlowScreenProps) {
      return open ? (
        <div data-testid="screen">
          <button type="button" onClick={onInspire}>
            inspire
          </button>
          <button
            type="button"
            onClick={() => {
              onFieldChange("from");
            }}
          >
            edit
          </button>
          {inspire}
        </div>
      ) : null;
    }
    function OwnReel({ onLand }: MobileSearchFlowInspireProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onLand("Oslo");
          }}
        >
          land
        </button>
      );
    }
    render(
      <MobileSearchFlow
        fields={[
          { id: "from", label: "Where from", value: "Paris" },
          { id: "to", label: "Where to" },
        ]}
        slots={{ search: OwnSearch, screen: OwnScreen, inspire: OwnReel }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));
    fireEvent.click(screen.getByRole("button", { name: "inspire" }));
    fireEvent.click(screen.getByRole("button", { name: "land" }));
    fireEvent.click(screen.getByRole("button", { name: "edit" }));
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(screen.getByTestId("screen")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('starts "Where from" from where you are, from its row or from "Current location", then moves on to "Where to"', async () => {
    vi.useFakeTimers();
    const onPlaceChange = vi.fn();
    function OwnSearch({ onFieldSelect }: MobileSearchFlowSearchProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onFieldSelect("from");
          }}
        >
          open
        </button>
      );
    }
    // "Current location" in the screen and the row show the same lookup: the flow runs it.
    function OwnScreen({ open, field, start, onLocate }: MobileSearchFlowScreenProps) {
      return open ? (
        <div data-testid="screen" data-field={field}>
          <button type="button" onClick={onLocate}>
            current location
          </button>
          {start}
        </div>
      ) : null;
    }
    function OwnLocate({ phase, onClick }: MobileSearchFlowLocateProps) {
      return (
        <button type="button" data-phase={phase} onClick={onClick}>
          here
        </button>
      );
    }
    render(
      <MobileSearchFlow
        slots={{ search: OwnSearch, screen: OwnScreen, locate: OwnLocate }}
        onLocate={() => ({ id: "lisbon", name: "Lisbon" })}
        onPlaceChange={onPlaceChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "open" }));
    fireEvent.click(screen.getByRole("button", { name: "current location" }));
    expect(screen.getByRole("button", { name: "here" })).toHaveAttribute(
      "data-phase",
      "locating",
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("button", { name: "here" })).toHaveAttribute(
      "data-phase",
      "found",
    );
    expect(onPlaceChange).toHaveBeenCalledWith("from", "Lisbon");
    // The pin is still setting down: the search waits for it, longer than for a reel.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByTestId("screen")).toHaveAttribute("data-field", "from");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(screen.getByTestId("screen")).toHaveAttribute("data-field", "to");
    vi.useRealTimers();
  });

  it.each([
    { moved: "picked that field by hand", press: "pick Rome", from: "Rome" },
    { moved: "gone to the other field", press: "to field", from: "Lisbon" },
    { moved: "put the screen away and opened it again", press: "again", from: "Lisbon" },
    { moved: "started to type", press: "type", from: "Lisbon" },
  ])(
    "leaves a visitor who has $moved where they are when the location answers",
    async ({ press, from }) => {
      vi.useFakeTimers();
      const onPlaceChange = vi.fn();
      let answer: (place: { id: string; name: string }) => void = () => undefined;
      function OwnSearch({ onFieldSelect }: MobileSearchFlowSearchProps) {
        return (
          <button
            type="button"
            onClick={() => {
              onFieldSelect("to");
            }}
          >
            open on to
          </button>
        );
      }
      function OwnScreen(props: MobileSearchFlowScreenProps) {
        const { open, field, onLocate, onSelect, onFieldChange, onOpenChange } = props;
        const actions = {
          "current location": () => {
            onLocate();
          },
          "pick Rome": () => {
            onSelect("from", { id: "rome", name: "Rome" });
          },
          "to field": () => {
            onFieldChange("to");
          },
          again: () => {
            onOpenChange(false);
          },
          type: () => props.onQueryChange?.("Por"),
        };
        return open ? (
          <div data-testid="screen" data-field={field}>
            {Object.entries(actions).map(([label, act]) => (
              <button key={label} type="button" onClick={act}>
                {label}
              </button>
            ))}
          </div>
        ) : null;
      }
      render(
        <MobileSearchFlow
          // The other field is filled, so a landing that moved on would close the screen.
          fields={[
            { id: "from", label: "Where from" },
            { id: "to", label: "Where to", value: "Porto" },
          ]}
          slots={{ search: OwnSearch, screen: OwnScreen }}
          onLocate={() =>
            new Promise<{ id: string; name: string }>((resolve) => {
              answer = resolve;
            })
          }
          onPlaceChange={onPlaceChange}
        />,
      );
      const tap = (name: string) => {
        fireEvent.click(screen.getByRole("button", { name }));
      };

      tap("open on to");
      tap("current location");
      tap(press);
      if (press === "again") tap("open on to");
      const shown = screen.getByTestId("screen").getAttribute("data-field");
      await act(async () => {
        answer({ id: "lisbon", name: "Lisbon" });
        await vi.advanceTimersByTimeAsync(0);
      });
      // The hold of a landed place begins once the answer is drawn.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });

      expect(screen.getByTestId("screen")).toHaveAttribute("data-field", shown);
      expect(onPlaceChange.mock.calls).toEqual([["from", from]]);
      vi.useRealTimers();
    },
  );

  it("rolls Inspire me in the screen, then moves on to an empty field or closes", () => {
    vi.useFakeTimers();
    function OwnSearch({ onFieldSelect }: MobileSearchFlowSearchProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onFieldSelect("to");
          }}
        >
          open
        </button>
      );
    }
    function OwnScreen({ open, field, onInspire, inspire }: MobileSearchFlowScreenProps) {
      return open ? (
        <div data-testid="screen" data-field={field}>
          <button type="button" onClick={onInspire}>
            inspire
          </button>
          {inspire}
        </div>
      ) : null;
    }
    function OwnInspire({ rolling, onLand }: MobileSearchFlowInspireProps) {
      return (
        <button
          type="button"
          onClick={() => {
            onLand("Kyoto");
          }}
        >
          {rolling ? "rolling" : "landed"}
        </button>
      );
    }
    const slots = { search: OwnSearch, screen: OwnScreen, inspire: OwnInspire };
    const roll = () => {
      fireEvent.click(screen.getByRole("button", { name: "open" }));
      fireEvent.click(screen.getByRole("button", { name: "inspire" }));
      fireEvent.click(screen.getByRole("button", { name: "rolling" }));
      expect(screen.getByRole("button", { name: "landed" })).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    };

    const { unmount } = render(<MobileSearchFlow slots={slots} />);
    roll();
    expect(screen.getByTestId("screen")).toHaveAttribute("data-field", "from");
    unmount();

    render(
      <MobileSearchFlow
        slots={slots}
        fields={[
          { id: "from", label: "Where from", value: "Amsterdam" },
          { id: "to", label: "Where to" },
        ]}
      />,
    );
    roll();
    expect(screen.queryByTestId("screen")).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<MobileSearchFlow />);

    await expectNoA11yViolations(container);
  });
});
