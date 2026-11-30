import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WordReel } from "./word-reel";

const ITEMS = ["Lisbon", "Kyoto", "Bergen"];

describe("WordReel", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props", () => {
    const { container } = render(<WordReel />);

    expect(container.firstElementChild).toHaveClass("word-reel");
  });

  it("merges className and forwards other props to the root", () => {
    render(<WordReel className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("word-reel", "custom");
  });

  it("rolls on press and lands on the result", async () => {
    const onLand = vi.fn();
    const { container } = render(
      <WordReel
        items={ITEMS}
        result="Bergen"
        spinMs={200}
        sound={false}
        onLand={onLand}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Spin" }));
    expect(container.firstElementChild).toHaveAttribute("data-state", "rolling");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(onLand).toHaveBeenCalledWith("Bergen");
    expect(container.firstElementChild).toHaveAttribute("data-state", "landed");
  });

  it("turns faster with each press", async () => {
    const words = Array.from({ length: 200 }, (_, index) => `Word ${String(index)}`);
    const travelled = async (presses: number) => {
      const { container, unmount } = render(<WordReel items={words} sound={false} />);
      for (let press = 0; press < presses; press += 1) {
        fireEvent.click(screen.getByRole("button", { name: "Spin" }));
        await act(async () => {
          await vi.advanceTimersByTimeAsync(100);
        });
      }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000 - presses * 100);
      });
      const reel = container.querySelector<HTMLElement>(".word-reel__reel");
      const offset = Number(reel?.style.getPropertyValue("--word-reel-offset"));
      unmount();
      return offset;
    };
    const [once, twice, often] = [
      await travelled(1),
      await travelled(2),
      await travelled(5),
    ];

    expect(twice).toBeGreaterThan(once + 1);
    expect(often).toBeGreaterThan(twice + 2);
  });

  it("picks up again when pressed while it lands", async () => {
    const onLand = vi.fn();
    render(<WordReel items={ITEMS} spinMs={200} sound={false} onLand={onLand} />);
    const press = () => fireEvent.click(screen.getByRole("button", { name: "Spin" }));

    press();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    press();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(onLand).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(onLand).toHaveBeenCalledOnce();
  });

  it.each([1, 2, 3, 5, 11, 24, 144, 1000])(
    "lands in the same time with %i words, on the word asked for",
    async (count) => {
      const words = Array.from({ length: count }, (_, index) => `Word ${String(index)}`);
      const wanted = `Word ${String(Math.floor(count * 0.8))}`;
      const onLand = vi.fn();
      const { container } = render(
        <WordReel
          items={words}
          result={wanted}
          spinMs={600}
          sound={false}
          onLand={onLand}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Spin" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2300);
      });
      expect(onLand).not.toHaveBeenCalled();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });

      expect(onLand).toHaveBeenCalledWith(wanted);
      const reel = container.querySelector<HTMLElement>(".word-reel__reel");
      const offset = Number(reel?.style.getPropertyValue("--word-reel-offset"));
      const column = [...(reel?.children ?? [])].map((word) => word.textContent);
      // Down, the column runs backwards after its first word.
      expect(column[column.length - 1 - offset]).toBe(wanted);
    },
  );

  it("never picks the word on show again", async () => {
    const landed: string[] = [];
    render(
      <WordReel
        items={["A", "B"]}
        spinMs={200}
        sound={false}
        onLand={(item) => landed.push(item)}
      />,
    );
    for (let roll = 0; roll < 4; roll += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Spin" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2500);
      });
    }

    expect(landed).toEqual(["B", "A", "B", "A"]);
  });

  it("keeps spinning while the result is null", async () => {
    const onLand = vi.fn();
    render(
      <WordReel
        items={ITEMS}
        rolling
        result={null}
        spinMs={200}
        sound={false}
        onLand={onLand}
      />,
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(onLand).not.toHaveBeenCalled();
  });

  it("runs either way, and drops the press when bare", () => {
    const { container } = render(<WordReel direction="down" bare />);

    expect(container.firstElementChild).toHaveAttribute("data-direction", "down");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    vi.useRealTimers();
    const { container } = render(<WordReel />);

    await expectNoA11yViolations(container);
  });
});
