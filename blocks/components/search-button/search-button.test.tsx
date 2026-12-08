import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SearchButton } from "./search-button";

describe("SearchButton", () => {
  it("renders closed with no props: one button in the tab order", () => {
    const { container } = render(<SearchButton />);

    expect(container.firstElementChild).toHaveClass("search-button");
    expect(container.firstElementChild).toHaveAttribute("data-state", "closed");
    expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("parts the round button from the field later, or at once with motion reduced", () => {
    vi.useFakeTimers();
    const { container, unmount } = render(<SearchButton defaultOpen />);
    const root = container.firstElementChild;
    expect(root).not.toHaveAttribute("data-parted");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(root).toHaveAttribute("data-parted");
    unmount();

    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const reduced = render(<SearchButton defaultOpen />);
    expect(reduced.container.firstElementChild).toHaveAttribute("data-parted");
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("keeps password managers out of its field: a search is no sign-in", () => {
    render(<SearchButton defaultOpen />);

    const field = screen.getByRole("searchbox");
    expect(field).toHaveAttribute("data-lpignore", "true");
    expect(field).toHaveAttribute("data-1p-ignore", "true");
    expect(field).toHaveAttribute("data-bwignore", "true");
    expect(field).toHaveAttribute("data-form-type", "other");
  });

  it("merges className and forwards other props to the root", () => {
    render(<SearchButton className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("search-button", "custom");
  });

  it("sets the radius it is given", () => {
    render(<SearchButton radius={20} data-testid="root" />);

    expect(
      screen.getByTestId("root").style.getPropertyValue("--search-button-radius"),
    ).toBe("20px");
  });

  it("opens under a press with the caret in the field, and says so", () => {
    const onOpenChange = vi.fn();
    render(<SearchButton onOpenChange={onOpenChange} data-testid="root" />);

    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByTestId("root")).toHaveAttribute("data-state", "open");
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveFocus();
  });

  it("hands the text to onValueChange as it is typed and to onSearch on Enter", () => {
    const onValueChange = vi.fn();
    const onSearch = vi.fn();
    render(
      <SearchButton defaultOpen onValueChange={onValueChange} onSearch={onSearch} />,
    );

    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "Lisbon" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(onValueChange).toHaveBeenLastCalledWith("Lisbon");
    expect(onSearch).toHaveBeenCalledWith("Lisbon");
  });

  it("closes by the round button: the field empties and the focus goes back", () => {
    const onValueChange = vi.fn();
    render(<SearchButton onValueChange={onValueChange} data-testid="root" />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Li" } });

    fireEvent.click(screen.getByRole("button", { name: "Close search" }));

    expect(screen.getByTestId("root")).toHaveAttribute("data-state", "closed");
    expect(onValueChange).toHaveBeenLastCalledWith("");
    expect(screen.getByRole("button", { name: "Search" })).toHaveFocus();
  });

  it("goes on showing the typed text while it dissolves, then empties", () => {
    vi.useFakeTimers();
    try {
      render(<SearchButton defaultOpen defaultValue="Lisbon" />);
      const field = screen.getByRole("searchbox");

      fireEvent.keyDown(field, { key: "Escape" });

      expect(field).toHaveValue("Lisbon");
      expect(field).toHaveAttribute("data-leaving");

      act(() => {
        vi.advanceTimersByTime(230);
      });

      expect(field).toHaveValue("");
      expect(field).not.toHaveAttribute("data-leaving");
    } finally {
      vi.useRealTimers();
    }
  });

  it("opened again before the text has gone, it is empty at once", () => {
    render(<SearchButton defaultOpen defaultValue="Lisbon" />);
    const field = screen.getByRole("searchbox");
    fireEvent.keyDown(field, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(field).toHaveValue("");
    expect(field).not.toHaveAttribute("data-leaving");
  });

  it("closes on Escape", () => {
    render(<SearchButton defaultOpen data-testid="root" />);

    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });

    expect(screen.getByTestId("root")).toHaveAttribute("data-state", "closed");
  });

  it("follows open and value when the page holds them", () => {
    const { rerender } = render(<SearchButton open value="Porto" data-testid="root" />);
    expect(screen.getByRole("searchbox")).toHaveValue("Porto");

    rerender(<SearchButton open={false} value="Porto" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveAttribute("data-state", "closed");
  });

  it("stands in the middle of its room by default, and where align puts it", () => {
    const { rerender } = render(<SearchButton data-testid="root" />);
    expect(screen.getByTestId("root")).toHaveAttribute("data-align", "center");

    rerender(<SearchButton align="end" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveAttribute("data-align", "end");
  });

  it("names its parts with the words it is given", () => {
    render(
      <SearchButton
        defaultOpen
        placeholder="Find a city"
        labels={{ open: "Buscar", field: "Cidade", close: "Fechar" }}
      />,
    );

    expect(screen.getByRole("button", { name: "Buscar" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Cidade" })).toHaveAttribute(
      "placeholder",
      "Find a city",
    );
    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
  });

  it("keeps only what can be used in the tab order", () => {
    render(<SearchButton />);
    const trigger = screen.getByRole("button", { name: "Search" });
    expect(trigger).not.toHaveAttribute("tabindex");

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("searchbox")).not.toHaveAttribute("tabindex");
    expect(screen.getByRole("button", { name: "Close search" })).not.toHaveAttribute(
      "inert",
    );
  });

  it("starts with the text it is given and does not search an unpressed Enter", () => {
    const onSearch = vi.fn();
    render(<SearchButton defaultOpen defaultValue="Porto" onSearch={onSearch} />);

    expect(screen.getByRole("searchbox")).toHaveValue("Porto");
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("has no accessibility violations, closed and open", async () => {
    const { container } = render(<SearchButton />);
    await expectNoA11yViolations(container);

    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    await expectNoA11yViolations(container);
  });
});
