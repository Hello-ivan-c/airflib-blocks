import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LikesCounter } from ".";

const button = () => screen.getByRole("button");

describe("LikesCounter", () => {
  it("starts at 999, not liked", () => {
    render(<LikesCounter sound={false} />);

    expect(button()).toHaveAccessibleName("Like, 999");
    expect(button()).toHaveAttribute("aria-pressed", "false");
  });

  it("likes into 1,000 and back", () => {
    const onLikedChange = vi.fn();
    const onCountChange = vi.fn();
    render(
      <LikesCounter
        sound={false}
        onLikedChange={onLikedChange}
        onCountChange={onCountChange}
      />,
    );

    fireEvent.click(button());
    expect(button()).toHaveAccessibleName("Like, 1,000");
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(onLikedChange).toHaveBeenLastCalledWith(true);
    expect(onCountChange).toHaveBeenLastCalledWith(1000);

    fireEvent.click(button());
    expect(button()).toHaveAccessibleName("Like, 999");
    expect(onLikedChange).toHaveBeenLastCalledWith(false);
  });

  it("rolls back a like the server refused, without reporting it as a new one", async () => {
    const onLikedChange = vi.fn(() => Promise.reject(new Error("refused")));
    render(<LikesCounter sound={false} onLikedChange={onLikedChange} />);

    await act(async () => {
      fireEvent.click(button());
      await Promise.resolve();
    });

    expect(button()).toHaveAccessibleName("Like, 999");
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(onLikedChange).toHaveBeenCalledTimes(1);
  });

  it("goes back to what was saved when a like and its undo are both refused", async () => {
    const onLikedChange = vi.fn(() => Promise.reject(new Error("refused")));
    render(<LikesCounter sound={false} onLikedChange={onLikedChange} />);

    await act(async () => {
      fireEvent.click(button());
      fireEvent.click(button());
      await Promise.resolve();
    });

    expect(button()).toHaveAccessibleName("Like, 999");
    expect(button()).toHaveAttribute("aria-pressed", "false");
  });

  it("takes a locale that carries options of its own", () => {
    render(<LikesCounter count={1240} locale="de-u-co-phonebk" sound={false} />);

    expect(button()).toHaveAccessibleName("Like, 1.240");
  });

  it("lets a newer tap outrank an older refusal", async () => {
    let refuse: () => void = () => undefined;
    const onLikedChange = vi
      .fn<(liked: boolean) => unknown>()
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            refuse = () => {
              reject(new Error("refused"));
            };
          }),
      )
      .mockImplementation(() => Promise.resolve());
    render(<LikesCounter sound={false} onLikedChange={onLikedChange} />);

    fireEvent.click(button());
    fireEvent.click(button());
    fireEvent.click(button());
    await act(async () => {
      refuse();
      await Promise.resolve();
    });

    expect(button()).toHaveAccessibleName("Like, 1,000");
  });

  it("shows only what it is given when controlled", () => {
    const { rerender } = render(<LikesCounter count={5} liked={false} sound={false} />);

    fireEvent.click(button());
    expect(button()).toHaveAccessibleName("Like, 5");
    rerender(<LikesCounter count={6} liked sound={false} />);
    expect(button()).toHaveAccessibleName("Like, 6");
    expect(button()).toHaveAttribute("aria-pressed", "true");
  });

  it("writes short numbers and other separators", () => {
    const { rerender } = render(<LikesCounter count={1240} compact sound={false} />);
    expect(button()).toHaveAccessibleName("Like, 1.2K");

    rerender(<LikesCounter count={1240} locale="de" sound={false} />);
    expect(button()).toHaveAccessibleName("Like, 1.240");
  });

  it("merges className and sets the size it is given", () => {
    render(<LikesCounter className="custom" size={32} />);

    expect(button()).toHaveClass("likes-counter", "custom");
    expect(button().style.getPropertyValue("--likes-counter-size")).toBe("32px");
  });

  it("does nothing when disabled", () => {
    render(<LikesCounter disabled sound={false} />);

    fireEvent.click(button());
    expect(button()).toHaveAccessibleName("Like, 999");
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<LikesCounter />);
    await expectNoA11yViolations(container);
  });
});
