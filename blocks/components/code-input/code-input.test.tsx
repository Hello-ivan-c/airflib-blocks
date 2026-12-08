import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SoundContext } from "../../lib/use-sound";
import { CodeInput } from "./code-input";

/** The one real field behind the boxes, found by its label. */
function field(): HTMLInputElement {
  const element = screen.getByLabelText("Verification code");
  if (!(element instanceof HTMLInputElement)) throw new Error("no code field");
  return element;
}

/** What the boxes show, one character per box ("·" for an empty one). */
function boxes(container: HTMLElement): string {
  return Array.from(
    container.querySelectorAll(".code-input__cell"),
    (cell) => cell.querySelector(".code-input__char")?.textContent ?? "·",
  ).join("");
}

/** A key as the browser applies it: the field's new value, with the caret where it lands. */
function edit(next: string, caret = next.length) {
  const input = field();
  fireEvent.change(input, {
    target: { value: next, selectionStart: caret, selectionEnd: caret },
  });
}

describe("CodeInput", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders with no props: six empty boxes over one autofill-ready field", () => {
    const { container } = render(<CodeInput />);

    expect(container.firstElementChild).toHaveClass("code-input");
    expect(boxes(container)).toBe("······");
    expect(field()).toHaveAttribute("autocomplete", "one-time-code");
    expect(field()).toHaveAttribute("inputmode", "numeric");
  });

  it("merges className and forwards other props to the root", () => {
    render(<CodeInput className="custom" data-testid="root" />);

    expect(screen.getByTestId("root")).toHaveClass("code-input", "custom");
  });

  it("sets the radius and the number of boxes it is given", () => {
    const { container } = render(<CodeInput radius={20} length={4} data-testid="root" />);
    const root = screen.getByTestId("root");

    expect(root.style.getPropertyValue("--code-input-radius")).toBe("20px");
    expect(root.style.getPropertyValue("--code-input-length")).toBe("4");
    expect(boxes(container)).toBe("····");
  });

  it("takes letters as capitals, with the full keyboard, when the code takes letters", () => {
    const onValueChange = vi.fn();
    const { container } = render(<CodeInput letters onValueChange={onValueChange} />);

    edit("a");
    edit("Ab1");
    fireEvent.paste(field(), {
      clipboardData: { getData: () => "Your code is xk42pq. Do not share it." },
    });

    expect(onValueChange).toHaveBeenLastCalledWith("XK42PQ");
    expect(boxes(container)).toBe("XK42PQ");
    expect(field()).toHaveAttribute("inputmode", "text");
    expect(field()).toHaveAttribute("autocapitalize", "characters");
  });

  it("puts each typed digit in the next box and ignores letters", () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <CodeInput sound={false} onValueChange={onValueChange} />,
    );

    edit("4");
    edit("48");
    edit("48a");

    expect(boxes(container)).toBe("48····");
    expect(onValueChange).toHaveBeenLastCalledWith("48");
    // The letter shows where it was typed, and slips off.
    expect(container.querySelector(".code-input__ghost")).toHaveTextContent("a");
  });

  it("tells screen readers what the boxes show: a refused key, checking, a wrong code", () => {
    vi.useFakeTimers();
    const { rerender } = render(<CodeInput sound={false} defaultValue="48" />);

    edit("48a");
    expect(field()).toHaveAccessibleDescription("Digits only");

    rerender(<CodeInput sound={false} defaultValue="48" checking />);
    expect(field()).toHaveAccessibleDescription("Checking the code");

    rerender(<CodeInput sound={false} defaultValue="48" error />);
    // The answer waits for the wave's pass to end.
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(field()).toHaveAccessibleDescription("That code didn't work");
    // Said, never shown: the falling red characters show it.
    expect(
      screen.getByText("That code didn't work").closest(".code-input__said"),
    ).not.toBeNull();
  });

  it("refuses nothing while it takes no keys: no letter slips over a right code", () => {
    const { container } = render(
      <CodeInput sound={false} defaultValue="482913" success />,
    );

    fireEvent.keyDown(field(), { key: "a" });

    expect(container.querySelector(".code-input__ghost")).toBeNull();
  });

  it("takes no edit while it takes no keys, even one set by a script", () => {
    const { container } = render(
      <CodeInput sound={false} defaultValue="4829" length={4} checking />,
    );

    edit("8291");

    expect(boxes(container)).toBe("4829");
  });

  it("refuses a character a phone keyboard types over a filled box, and keeps the one there", () => {
    const { container } = render(<CodeInput sound={false} defaultValue="12" />);

    edit("1-", 2);

    expect(boxes(container)).toBe("12····");
    expect(container.querySelector(".code-input__ghost")).toHaveTextContent("-");
  });

  it("takes no paste while it takes no keys", () => {
    const onComplete = vi.fn();
    const { container } = render(
      <CodeInput
        sound={false}
        defaultValue="4829"
        length={4}
        checking
        onComplete={onComplete}
      />,
    );

    fireEvent.paste(field(), { clipboardData: { getData: () => "1375" } });

    expect(boxes(container)).toBe("4829");
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("takes no keys from the moment a wrong code starts to shake", () => {
    vi.useFakeTimers();
    const { rerender } = render(<CodeInput sound={false} defaultValue="482913" />);

    rerender(<CodeInput sound={false} defaultValue="482913" error />);

    // Still shaking: the characters have not started to fall.
    expect(field()).toHaveAttribute("readonly");
  });

  it("leaves a code that is wrong from the start to be edited", () => {
    render(<CodeInput sound={false} defaultValue="482913" error />);

    expect(field()).not.toHaveAttribute("readonly");
  });

  it("offers no suggested code while it parts after a right one", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const props = { sound: false, suggestedCode: "4829", length: 4, onComplete } as const;
    const { container, rerender } = render(<CodeInput {...props} value="1375" success />);

    rerender(<CodeInput {...props} value="" />);
    fireEvent.pointerDown(field());

    expect(boxes(container)).toBe("····");
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("shows a hidden character typed over another before it melts", () => {
    vi.useFakeTimers();
    const { container } = render(<CodeInput sound={false} masked />);
    const first = () => container.querySelector(".code-input__char");
    edit("4");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(first()).toHaveAttribute("data-hidden");

    edit("7", 1);

    expect(first()).toHaveTextContent("7");
    expect(first()).not.toHaveAttribute("data-hidden");
  });

  it("types a held key once, never a run of it", () => {
    render(<CodeInput sound={false} />);

    const held = fireEvent.keyDown(field(), { key: "7", repeat: true });
    const refusedHeld = fireEvent.keyDown(field(), { key: "a", repeat: true });

    expect(held).toBe(false);
    expect(refusedHeld).toBe(false);
    expect(document.querySelector(".code-input__ghost")).toBeNull();
  });

  it("calls onComplete once every box is filled", () => {
    const onComplete = vi.fn();
    render(
      <CodeInput sound={false} length={4} defaultValue="123" onComplete={onComplete} />,
    );

    edit("1234");

    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
  });

  it("takes a pasted code whole, without its spaces and dashes", () => {
    const onComplete = vi.fn();
    const { container } = render(<CodeInput sound={false} onComplete={onComplete} />);

    fireEvent.paste(field(), { clipboardData: { getData: () => "482-913" } });

    expect(boxes(container)).toBe("482913");
    expect(onComplete).toHaveBeenCalledWith("482913");
  });

  it("takes an SMS autofill dropped in beside typed digits as the whole code", () => {
    const onComplete = vi.fn();
    const { container } = render(
      <CodeInput sound={false} defaultValue="12" onComplete={onComplete} />,
    );

    edit("12482913");

    expect(boxes(container)).toBe("482913");
    expect(onComplete).toHaveBeenCalledWith("482913");
  });

  it("clears a digit with Backspace and moves back a box", () => {
    const { container } = render(<CodeInput sound={false} defaultValue="4829" />);
    fireEvent.focus(field());

    edit("482", 3);
    expect(boxes(container)).toBe("482···");
    expect(container.querySelector(".code-input__cell[data-active]")).toBe(
      container.querySelectorAll(".code-input__cell")[3],
    );

    edit("48", 2);
    expect(boxes(container)).toBe("48····");
    expect(container.querySelector(".code-input__cell[data-active]")).toBe(
      container.querySelectorAll(".code-input__cell")[2],
    );
  });

  it("selects no digit once the code takes no keys, so a phone draws no selection handles", () => {
    const { rerender } = render(<CodeInput sound={false} defaultValue="482913" />);
    const input = field();

    fireEvent.focus(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([5, 6]);
    rerender(<CodeInput sound={false} defaultValue="482913" success />);
    expect([input.selectionStart, input.selectionEnd]).toEqual([6, 6]);
  });

  it("moves between the filled boxes with the arrow keys, and selects the digit there", () => {
    const { container } = render(<CodeInput sound={false} defaultValue="482" />);
    const input = field();
    const active = () =>
      Array.from(container.querySelectorAll(".code-input__cell")).findIndex((cell) =>
        cell.hasAttribute("data-active"),
      );

    fireEvent.focus(input);
    expect(active()).toBe(3);
    fireEvent.keyDown(input, { key: "ArrowLeft" });
    fireEvent.keyDown(input, { key: "ArrowLeft" });
    expect(active()).toBe(1);
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2]);
    fireEvent.keyDown(input, { key: "End" });
    fireEvent.keyDown(input, { key: "ArrowRight" });
    // Never past the first empty box.
    expect(active()).toBe(3);
  });

  it("follows a controlled value", () => {
    function Controlled() {
      const [code, setCode] = useState("");
      return (
        <>
          <CodeInput sound={false} value={code} onValueChange={setCode} />
          <output>{code}</output>
        </>
      );
    }
    const { container } = render(<Controlled />);

    edit("7");

    expect(screen.getByRole("status")).toHaveTextContent("7");
    expect(boxes(container)).toBe("7·····");
  });

  it("marks a wrong code, says why and shakes once per error", () => {
    const { container, rerender } = render(
      <CodeInput sound={false} defaultValue="482913" />,
    );
    expect(field()).not.toHaveAttribute("aria-invalid");

    rerender(<CodeInput sound={false} defaultValue="482913" error />);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(field()).toHaveAccessibleDescription("That code didn't work");
    expect(container.querySelector("[data-shake]")).not.toBeNull();

    rerender(<CodeInput sound={false} defaultValue="482913" error="Too many tries" />);
    expect(field()).toHaveAccessibleDescription("Too many tries");
  });

  it("counts down to sending again, then sends and counts down anew", async () => {
    vi.useFakeTimers();
    const onResend = vi.fn();
    render(<CodeInput sound={false} resendIn={3} onResend={onResend} />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole("timer")).toHaveAccessibleName("Send again in 0:03");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByRole("timer")).toHaveAccessibleName("Send again in 0:02");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    fireEvent.click(screen.getByRole("button", { name: "Send code again" }));
    expect(onResend).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("timer")).toHaveAccessibleName("Send again in 0:03");
  });

  it("takes no input and no resend while disabled", () => {
    render(<CodeInput disabled resendIn={0} />);

    expect(field()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send code again" })).toBeDisabled();
  });

  it("speaks the words it is given, and keeps the rest", () => {
    render(<CodeInput labels={{ label: "Código" }} resend={false} />);

    expect(screen.getByLabelText("Código")).toBeInTheDocument();
    expect(screen.queryByRole("timer")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<CodeInput error defaultValue="482913" />);

    await expectNoA11yViolations(container);
  });

  it("melts each character into a dot a moment after it lands", () => {
    vi.useFakeTimers();
    const { container } = render(<CodeInput sound={false} masked />);

    edit("4");
    const typed = () => container.querySelector(".code-input__char");
    expect(typed()).not.toHaveAttribute("data-hidden");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(typed()).toHaveAttribute("data-hidden");
    expect(typed()?.querySelector(".code-input__dot")).not.toBeNull();
  });

  it("typed quickly, hides the one before only once it has surfaced, never mid-way", () => {
    vi.useFakeTimers();
    const { container } = render(<CodeInput sound={false} masked />);
    const char = (at: number) => container.querySelectorAll(".code-input__char")[at];

    edit("4");
    act(() => {
      vi.advanceTimersByTime(100);
    });
    edit("48");
    expect(char(0)).not.toHaveAttribute("data-hidden");
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(char(0)).toHaveAttribute("data-hidden");
    expect(char(1)).not.toHaveAttribute("data-hidden");
  });

  it("deletes a hidden character as it was seen: still a digit, or already a dot", () => {
    vi.useFakeTimers();
    const { container } = render(<CodeInput sound={false} masked />);
    const gone = () => container.querySelector(".code-input__gone");

    edit("4");
    edit("");
    expect(gone()).toHaveTextContent("4");
    expect(gone()?.querySelector(".code-input__dot")).toBeNull();

    edit("4");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    edit("");
    expect(gone()?.querySelector(".code-input__dot")).not.toBeNull();
  });

  it("hides a whole code that arrives as soon as it has landed, never showing it a moment", () => {
    vi.useFakeTimers();
    const { container } = render(
      <CodeInput sound={false} masked suggestedCode="4829" length={4} />,
    );

    fireEvent.pointerDown(field());
    act(() => {
      vi.advanceTimersByTime(400);
    });

    const chars = container.querySelectorAll(".code-input__char");
    expect(chars).toHaveLength(4);
    chars.forEach((char) => {
      expect(char).toHaveAttribute("data-hidden");
    });
  });

  it("takes a suggested code at a tap, as a button: no focus, no caret", () => {
    const onComplete = vi.fn();
    const { container } = render(
      <CodeInput sound={false} suggestedCode="482 913" onComplete={onComplete} />,
    );
    expect(container.firstElementChild).toHaveAttribute("data-suggests");

    const tap = fireEvent.pointerDown(field());

    expect(tap).toBe(false);
    expect(boxes(container)).toBe("482913");
    expect(onComplete).toHaveBeenCalledWith("482913");
    expect(container.querySelectorAll('[data-motion="arrive"]')).toHaveLength(6);
    expect(container.querySelector(".code-input__focus")).not.toHaveAttribute(
      "data-shown",
    );
    expect(container.firstElementChild).not.toHaveAttribute("data-suggests");
  });

  it("takes a suggested code at once when the field is reached by keyboard", () => {
    const { container } = render(
      <CodeInput sound={false} suggestedCode="4829" length={4} />,
    );

    fireEvent.focus(field());

    expect(boxes(container)).toBe("4829");
  });

  it("shakes a wrong code's characters out, then empties it for another try", () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    const { container, rerender } = render(
      <CodeInput sound={false} defaultValue="482913" onValueChange={onValueChange} />,
    );

    rerender(
      <CodeInput
        sound={false}
        defaultValue="482913"
        onValueChange={onValueChange}
        error
      />,
    );
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(container.querySelector(".code-input__cells")).toHaveAttribute("data-drop");
    expect(field()).toHaveAttribute("readonly");
    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(boxes(container)).toBe("······");
    expect(onValueChange).toHaveBeenLastCalledWith("");
    expect(screen.getByText("That code didn't work")).toBeInTheDocument();
  });

  it("joins a right code at any elasticity, firm to a jelly", () => {
    for (const elasticity of [0, 50, 100]) {
      const { container, unmount } = render(
        <CodeInput sound={false} defaultValue="482913" success elasticity={elasticity} />,
      );
      expect(container.firstElementChild).toHaveAttribute("data-success");
      unmount();
    }
  });

  it("says a right code is right", () => {
    const { container } = render(
      <CodeInput sound={false} defaultValue="482913" success />,
    );

    expect(container.firstElementChild).toHaveAttribute("data-success");
    expect(field()).toHaveAccessibleDescription("Code confirmed");
    expect(field()).toHaveAttribute("readonly");
  });

  it("plays each character's entrance once: a key typed after a fill rises, and the rest stay", () => {
    vi.useFakeTimers();
    const { container } = render(<CodeInput sound={false} suggestedCode="4829" />);

    fireEvent.pointerDown(field());
    const filled = container.querySelector(".code-input__char");
    edit("48291");

    const chars = container.querySelectorAll(".code-input__char");
    expect(chars[0]).toBe(filled);
    expect(chars[0]).toHaveAttribute("data-motion", "arrive");
    expect(chars[4]).toHaveAttribute("data-motion", "type");
  });

  it("lets a quick answer wait for the wave's pass to end, never cutting it off", () => {
    vi.useFakeTimers();
    const { container, rerender } = render(
      <CodeInput sound={false} defaultValue="482913" checking />,
    );
    act(() => {
      vi.advanceTimersByTime(300);
    });

    rerender(<CodeInput sound={false} defaultValue="482913" success />);
    expect(container.firstElementChild).toHaveAttribute("data-checking");
    expect(container.firstElementChild).not.toHaveAttribute("data-success");
    act(() => {
      vi.advanceTimersByTime(750);
    });

    expect(container.firstElementChild).not.toHaveAttribute("data-checking");
    expect(container.firstElementChild).toHaveAttribute("data-success");
  });

  it("runs a wave through the characters while the code is checked", () => {
    const { container } = render(
      <CodeInput sound={false} defaultValue="482913" checking />,
    );

    expect(container.firstElementChild).toHaveAttribute("data-checking");
    expect(field()).toHaveAttribute("readonly");
  });
});

describe("CodeInput tap sound", () => {
  it("clicks on the tap that takes the field, as Input does, and not on the taps after it", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    const { container } = render(
      <SoundContext.Provider value={player}>
        <CodeInput />
      </SoundContext.Provider>,
    );
    const field = container.querySelector("input");
    if (!field) throw new Error("no field");
    fireEvent.pointerDown(field, { button: 0 });
    expect(player.play).toHaveBeenLastCalledWith("switch", { on: true });
    act(() => {
      field.focus();
    });
    player.play.mockClear();
    fireEvent.pointerDown(field, { button: 0 });
    expect(player.play).not.toHaveBeenCalled();
  });

  it("stays quiet with sound off", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    const { container } = render(
      <SoundContext.Provider value={player}>
        <CodeInput sound={false} />
      </SoundContext.Provider>,
    );
    const field = container.querySelector("input");
    if (field) fireEvent.pointerDown(field, { button: 0 });
    expect(player.play).not.toHaveBeenCalled();
  });
});
