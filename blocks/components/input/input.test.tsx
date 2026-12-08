import { expectNoA11yViolations } from "@airflib/test-utils";
import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { createRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SoundContext } from "../../lib/use-sound";
import { Input } from "./input";
import type { PhoneValueDetails } from "./input.types";

/** The root around the input: what carries the field's state as data attributes. */
function rootOf(input: HTMLElement): HTMLElement {
  const root = input.closest(".input");
  if (!(root instanceof HTMLElement)) throw new Error("no root");
  return root;
}

const field = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: "Phone number" });
const countrySelect = (): HTMLSelectElement =>
  screen.getByRole("combobox", { name: "Country" });
const country = () => countrySelect().selectedOptions[0]?.textContent;
const options = () =>
  Array.from(countrySelect().options).map((option) => option.textContent);

function paste(input: HTMLElement, text: string) {
  fireEvent.paste(input, { clipboardData: { getData: () => text } });
}

function mockReducedMotion(): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Input", () => {
  it("names the field by its kind until a label is given", () => {
    const { rerender } = render(<Input type="email" />);
    expect(screen.getByRole("textbox", { name: "Email" })).toBeInTheDocument();

    rerender(<Input type="email" label="Work email" />);
    expect(screen.getByRole("textbox", { name: "Work email" })).toBeInTheDocument();
  });

  it("takes its state: wrong or off, on every kind", () => {
    const { rerender } = render(<Input />);
    expect(screen.getByRole("textbox")).not.toHaveAttribute("aria-invalid");

    rerender(<Input state="invalid" />);
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");

    rerender(<Input type="password" state="disabled" />);
    expect(screen.getByLabelText("Password")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Show password" })).toBeDisabled();
  });

  it("starts afresh when its kind changes", () => {
    const { container, rerender } = render(<Input defaultValue="Ada" />);

    rerender(<Input type="password" />);
    const input = screen.getByLabelText("Password");

    expect(input).toHaveValue("");
    expect(container.querySelector(".input")).toHaveAttribute("data-type", "password");
  });

  it("types into the field from a press on its padding, never from one in its own controls", () => {
    render(<Input type="tel" sound={false} />);
    const input = field();
    const box = input.closest(".input__box");
    if (!(box instanceof HTMLElement)) throw new Error("no box");

    fireEvent.pointerUp(box, { button: 0, isPrimary: true });
    expect(input).toHaveFocus();

    countrySelect().focus();
    fireEvent.pointerUp(countrySelect(), { button: 0, isPrimary: true });
    expect(countrySelect()).toHaveFocus();
  });

  describe("text", () => {
    it("renders a labelled input with no props", () => {
      render(<Input />);

      expect(screen.getByRole("textbox", { name: "Name" })).toHaveClass("input__control");
    });

    it("puts className and style on the root, and other props and the ref on the input", () => {
      const ref = createRef<HTMLInputElement>();
      render(
        <Input
          ref={ref}
          className="custom"
          name="email"
          autoComplete="email"
          inputMode="email"
          type="email"
          placeholder="you@example.com"
          data-testid="input"
        />,
      );
      const input = screen.getByTestId("input");

      expect(ref.current).toBe(input);
      expect(input).toHaveAttribute("name", "email");
      expect(input).toHaveAttribute("autocomplete", "email");
      expect(input).toHaveAttribute("inputmode", "email");
      expect(input).toHaveAttribute("type", "email");
      expect(input).toHaveAttribute("placeholder", "you@example.com");
      expect(rootOf(input)).toHaveClass("input", "custom");
    });

    it("sets the radius it is given", () => {
      render(<Input radius={20} />);

      expect(
        rootOf(screen.getByRole("textbox")).style.getPropertyValue("--input-radius"),
      ).toBe("20px");
    });

    it("raises the label while focused, and keeps it up once filled", () => {
      render(<Input label="Email" />);
      const input = screen.getByRole("textbox", { name: "Email" });
      const root = rootOf(input);

      expect(root).not.toHaveAttribute("data-focused");
      expect(root).not.toHaveAttribute("data-filled");
      fireEvent.focus(input);
      expect(root).toHaveAttribute("data-focused");
      fireEvent.change(input, { target: { value: "ada" } });
      fireEvent.blur(input);

      expect(root).not.toHaveAttribute("data-focused");
      expect(root).toHaveAttribute("data-filled");
    });

    it("starts with the label up when it has a value", () => {
      render(<Input defaultValue="Ada" />);

      expect(rootOf(screen.getByRole("textbox"))).toHaveAttribute("data-filled");
    });

    it("keeps the label above the field when asked", () => {
      render(<Input labelStyle="above" label="Email" />);
      const input = screen.getByRole("textbox", { name: "Email" });

      expect(rootOf(input)).toHaveAttribute("data-label-style", "above");
      expect(input.closest(".input__box")?.querySelector("label")).toBeNull();
    });

    it("describes the field by its hint", () => {
      render(<Input hint="We'll never share it" />);

      expect(screen.getByRole("textbox")).toHaveAccessibleDescription(
        "We'll never share it",
      );
    });

    it("marks a wrong field and reads its message in place of the hint", () => {
      render(<Input hint="Your work address" error="Enter a valid email" />);
      const input = screen.getByRole("textbox");

      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription("Enter a valid email");
      expect(
        screen.getByText("Enter a valid email").closest("[aria-live]"),
      ).toHaveAttribute("aria-live", "polite");
      expect(screen.queryByText("Your work address")).toBeNull();
    });

    it("marks a wrong field without a message when error is true, keeping the hint", () => {
      render(<Input hint="Your work address" error aria-describedby="elsewhere" />);
      const input = screen.getByRole("textbox");

      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input.getAttribute("aria-describedby")).toMatch(/^elsewhere \S+-message$/);
    });

    it("clears with its button, tells onChange and onValueChange, and keeps typing there", () => {
      vi.useFakeTimers();
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      render(
        <Input
          clearable
          sound={false}
          defaultValue="ada@lovelace.dev"
          onChange={onChange}
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("textbox");

      fireEvent.click(screen.getByRole("button", { name: "Clear" }));
      // The text is wiped away first: the field still holds it until the wipe ends.
      expect(input).toHaveValue("ada@lovelace.dev");
      expect(input).toHaveAttribute("data-erasing");
      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(input).toHaveValue("");
      expect(onValueChange).toHaveBeenCalledWith("");
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(input).toHaveFocus();
      expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
      vi.useRealTimers();
    });

    it("empties at once under reduced motion, with no wipe", () => {
      mockReducedMotion();
      const onValueChange = vi.fn();
      render(
        <Input
          clearable
          sound={false}
          defaultValue="ada"
          onValueChange={onValueChange}
        />,
      );
      const input = screen.getByRole("textbox");

      fireEvent.click(screen.getByRole("button", { name: "Clear" }));

      expect(input).toHaveValue("");
      expect(input).not.toHaveAttribute("data-erasing");
      expect(onValueChange).toHaveBeenCalledWith("");
    });

    it("leaves nothing waiting when it goes away mid-wipe", () => {
      vi.useFakeTimers();
      const onValueChange = vi.fn();
      const { unmount } = render(
        <Input
          clearable
          sound={false}
          defaultValue="ada"
          onValueChange={onValueChange}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Clear" }));
      unmount();

      expect(vi.getTimerCount()).toBe(0);
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("shows no clear button while empty, disabled or read-only", () => {
      const { rerender } = render(<Input clearable />);
      expect(screen.queryByRole("button")).toBeNull();

      rerender(<Input clearable defaultValue="x" disabled />);
      expect(screen.queryByRole("button")).toBeNull();

      rerender(<Input clearable value="x" readOnly />);
      expect(screen.queryByRole("button")).toBeNull();
    });

    it("counts characters against maxLength, seen and read out", () => {
      render(<Input counter maxLength={10} defaultValue="Ada" />);
      const input = screen.getByRole("textbox");

      // Seen as drums that turn (lib/rolling-number) over the maximum; read out in words.
      expect(screen.getByText("/10")).toBeInTheDocument();
      expect(input).toHaveAccessibleDescription("3 of 10 characters");
      fireEvent.change(input, { target: { value: "Ada L" } });
      expect(input).toHaveAccessibleDescription("5 of 10 characters");
    });

    it("knocks the count back when typing runs into the limit", () => {
      const { container } = render(<Input counter maxLength={3} defaultValue="Ada" />);
      const input = screen.getByRole<HTMLInputElement>("textbox");
      input.focus();
      input.setSelectionRange(3, 3);

      act(() => {
        input.dispatchEvent(
          new InputEvent("beforeinput", {
            inputType: "insertText",
            data: "x",
            bubbles: true,
          }),
        );
      });

      expect(container.querySelector(".input-counter__now")).toHaveAttribute("data-bump");
    });

    it("shows no counter without maxLength", () => {
      render(<Input counter defaultValue="Ada" />);

      expect(screen.queryByText(/\d+\/\d+/)).toBeNull();
    });

    it("shows only the value it is given when controlled", () => {
      const onValueChange = vi.fn();
      const { rerender } = render(<Input value="Ada" onValueChange={onValueChange} />);
      const input = screen.getByRole("textbox");

      fireEvent.change(input, { target: { value: "Adam" } });
      expect(onValueChange).toHaveBeenCalledWith("Adam");
      expect(input).toHaveValue("Ada");
      rerender(<Input value="Grace" onValueChange={onValueChange} />);
      expect(input).toHaveValue("Grace");
    });

    it("follows its parent's state when controlled", () => {
      function Lowercase() {
        const [email, setEmail] = useState("");
        return (
          <Input
            value={email}
            onValueChange={(next) => {
              setEmail(next.toLowerCase());
            }}
          />
        );
      }
      render(<Lowercase />);
      const input = screen.getByRole("textbox");

      fireEvent.change(input, { target: { value: "ADA" } });
      expect(input).toHaveValue("ada");
    });

    it("is focused from the first frame when it takes the focus as it mounts", () => {
      // Focused before its effects run, as `autoFocus` does.
      render(
        <Input
          ref={(node) => {
            node?.focus();
          }}
        />,
      );

      expect(screen.getByRole("textbox")).toHaveFocus();
      expect(rootOf(screen.getByRole("textbox"))).toHaveAttribute("data-focused");
    });

    it("passes the native minLength to the input", () => {
      render(<Input minLength={2} />);

      expect(screen.getByRole("textbox")).toHaveAttribute("minlength", "2");
    });

    it("folds an icon in when one is given, and out when it is taken away", () => {
      vi.useFakeTimers();
      const icon = <svg data-testid="icon" />;
      const { container, rerender } = render(<Input />);
      const root = container.querySelector(".input");
      expect(root).not.toHaveAttribute("data-leading");

      rerender(<Input leading={icon} />);
      expect(root).toHaveAttribute("data-leading");
      expect(container.querySelector(".input__leading")).toHaveAttribute("data-arriving");
      act(() => {
        vi.advanceTimersByTime(400);
      });

      // Taken away, it stays to fold its room shut, and the label follows it there.
      rerender(<Input leading={false} />);
      expect(screen.getByTestId("icon")).toBeInTheDocument();
      expect(container.querySelector(".input__leading")).toHaveAttribute("data-leaving");
      expect(root).toHaveAttribute("data-leading-folding");
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(screen.queryByTestId("icon")).toBeNull();
      expect(root).not.toHaveAttribute("data-leading");
      expect(root).not.toHaveAttribute("data-leading-folding");
    });

    it("stands an icon given from the first frame without folding it in", () => {
      const { container } = render(<Input leading={<svg />} />);

      expect(container.querySelector(".input__leading")).not.toHaveAttribute(
        "data-arriving",
      );
    });

    it("draws no trailing room for nothing, but does for a 0", () => {
      const { container, rerender } = render(<Input trailing={false} />);
      expect(container.querySelector(".input__trailing")).toBeNull();

      rerender(<Input trailing={0} />);
      expect(container.querySelector(".input__trailing")).toHaveTextContent("0");
    });

    it("passes disabled, readOnly and required to the input", () => {
      render(<Input disabled readOnly required label="Email" />);
      const input = screen.getByRole("textbox", { name: "Email" });

      expect(input).toBeDisabled();
      expect(input).toHaveAttribute("readonly");
      expect(input).toBeRequired();
    });

    it("speaks the words it is given, and keeps the rest", () => {
      render(<Input clearable defaultValue="x" labels={{ clear: "Borrar" }} />);

      expect(screen.getByRole("button", { name: "Borrar" })).toBeInTheDocument();
    });

    it("has no accessibility violations, error and counter included", async () => {
      const { container } = render(
        <Input
          clearable
          counter
          maxLength={20}
          defaultValue="ada"
          hint="Hint"
          error="Wrong"
        />,
      );

      await expectNoA11yViolations(container);
    });
  });

  describe("password", () => {
    it("is a labelled password input with nothing else set", () => {
      render(<Input type="password" />);

      const input = screen.getByLabelText("Password");
      expect(input).toHaveAttribute("type", "password");
      expect(input).toHaveAttribute("autocomplete", "current-password");
      expect(screen.queryByText(/Use at least/)).not.toBeInTheDocument();
    });

    it("shows and hides the password, keeping the value, the focus and the caret", () => {
      render(<Input type="password" defaultValue="secret-words" sound={false} />);
      const input = screen.getByLabelText<HTMLInputElement>("Password");
      input.focus();
      input.setSelectionRange(3, 6);
      const toggle = screen.getByRole("button", { name: "Show password" });

      const press = createEvent.pointerDown(toggle, { button: 0 });
      fireEvent(toggle, press);
      fireEvent.click(toggle);

      expect(press.defaultPrevented).toBe(true);
      expect(input).toHaveAttribute("type", "text");
      expect(input).toHaveValue("secret-words");
      expect(input).toHaveFocus();
      expect([input.selectionStart, input.selectionEnd]).toEqual([3, 6]);
      fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
      expect(input).toHaveAttribute("type", "password");
    });

    it("works controlled, and reports every change", () => {
      const onValueChange = vi.fn();
      render(<Input type="password" value="abc" onValueChange={onValueChange} />);
      const input = screen.getByLabelText("Password");

      fireEvent.change(input, { target: { value: "abcd" } });

      expect(onValueChange).toHaveBeenCalledWith("abcd");
      expect(input).toHaveValue("abc");
    });

    it("on sign-up, asks for a new password and rates it as you type", () => {
      const onStrengthChange = vi.fn();
      render(
        <Input type="password" purpose="sign-up" onStrengthChange={onStrengthChange} />,
      );
      const input = screen.getByLabelText("Password");
      expect(input).toHaveAttribute("autocomplete", "new-password");
      expect(screen.getByText("Use at least 8 characters")).toBeInTheDocument();
      expect(onStrengthChange).toHaveBeenLastCalledWith(0);

      const steps = [
        { typed: "abc", word: "Too short", rule: "Use at least 8 characters", score: 0 },
        {
          typed: "password",
          word: "Weak",
          rule: "Avoid predictable patterns",
          score: 1,
        },
        {
          typed: "lisbonbeach",
          word: "Fair",
          rule: "Add capitals, digits or symbols",
          score: 2,
        },
        { typed: "kT9#mQ2xLp", word: "Good", rule: null, score: 3 },
        { typed: "Lisbon-beach-42", word: "Strong", rule: null, score: 4 },
      ];
      for (const step of steps) {
        fireEvent.change(input, { target: { value: step.typed } });

        // The line it was rolls out beside the new one, hidden from screen readers.
        const shown = { ignore: 'script, style, [aria-hidden="true"] *' };
        expect(screen.getByText(step.word, shown)).toBeInTheDocument();
        if (step.rule) expect(screen.getByText(step.rule, shown)).toBeInTheDocument();
        expect(onStrengthChange).toHaveBeenLastCalledWith(step.score);
      }
      expect(input).toHaveAccessibleDescription("Strength: Strong");
      fireEvent.change(input, { target: { value: "kT9#mQ2x" } });
      expect(input).toHaveAccessibleDescription(
        "Strength: Fair Add a few more characters",
      );
    });

    it("gives the strength as its hint line: off with strengthHint, and an error takes its place", () => {
      const { rerender } = render(
        <Input type="password" purpose="sign-up" defaultValue="lisbonbeach" />,
      );
      const input = screen.getByLabelText("Password");
      expect(input).toHaveAccessibleDescription(
        "Strength: Fair Add capitals, digits or symbols",
      );

      rerender(
        <Input
          type="password"
          purpose="sign-up"
          defaultValue="lisbonbeach"
          strengthHint={false}
        />,
      );
      // It fades away, hidden from screen readers as it goes.
      expect(
        screen.queryByText("Fair", { ignore: 'script, style, [aria-hidden="true"] *' }),
      ).not.toBeInTheDocument();
      expect(input).not.toHaveAccessibleDescription();

      rerender(
        <Input
          type="password"
          purpose="sign-up"
          defaultValue="lisbonbeach"
          error="Try another password"
        />,
      );
      expect(input).toHaveAccessibleDescription("Try another password");
    });

    it("reports the strength it starts with, once", () => {
      const onStrengthChange = vi.fn();
      render(
        <Input
          type="password"
          purpose="sign-up"
          defaultValue="Lisbon-beach-42"
          onStrengthChange={onStrengthChange}
        />,
      );

      expect(onStrengthChange).toHaveBeenCalledTimes(1);
      expect(onStrengthChange).toHaveBeenCalledWith(4);
    });

    it("gives the input a minimum length only when one is passed", () => {
      const { rerender } = render(<Input type="password" purpose="sign-up" />);
      // The default only rates: it never stops a form.
      expect(screen.getByLabelText("Password")).not.toHaveAttribute("minlength");

      rerender(<Input type="password" purpose="sign-up" minLength={12} />);
      expect(screen.getByLabelText("Password")).toHaveAttribute("minlength", "12");
    });

    it("follows the minimum length it is given", () => {
      render(
        <Input
          type="password"
          purpose="sign-up"
          minLength={12}
          defaultValue="Lisbon-42"
        />,
      );

      expect(screen.getByText("Too short")).toBeInTheDocument();
      expect(screen.getByText("Use at least 12 characters")).toBeInTheDocument();
    });

    it("says Caps Lock is on while the field has focus, in a live region kept in the page", () => {
      render(<Input type="password" />);
      const input = screen.getByLabelText("Password");
      // There before it has anything to say, so its words are read out as they come.
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(input).not.toHaveAccessibleDescription();

      fireEvent.keyDown(input, { key: "A", modifierCapsLock: true });
      expect(screen.getByRole("status")).toHaveTextContent("Caps Lock is on");
      expect(input).toHaveAccessibleDescription("Caps Lock is on");

      fireEvent.blur(input);
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("shows an error and marks the input invalid", () => {
      render(<Input type="password" error="Wrong password" />);
      const input = screen.getByLabelText("Password");

      expect(input).toBeInvalid();
      expect(input).toHaveAccessibleDescription("Wrong password");
      expect(rootOf(input)).toHaveAttribute("data-invalid");
    });

    it("takes no input while disabled", () => {
      render(<Input type="password" disabled />);

      expect(screen.getByLabelText("Password")).toBeDisabled();
      expect(screen.getByRole("button", { name: "Show password" })).toBeDisabled();
    });

    it("speaks the words it is given, and keeps the rest", () => {
      render(<Input type="password" label="Contraseña" />);

      expect(screen.getByLabelText("Contraseña")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Show password" })).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
      const { container } = render(
        <Input
          type="password"
          purpose="sign-up"
          defaultValue="password"
          error="Too common"
        />,
      );

      await expectNoA11yViolations(container);
    });
  });

  describe("phone number", () => {
    it("is a labelled field before its country select with nothing else set", () => {
      render(<Input type="tel" />);

      expect(field()).toHaveAttribute("inputmode", "tel");
      expect(field()).toHaveAttribute("autocomplete", "tel");
      // The number's grouping is the field's own placeholder, laid over it.
      expect(screen.getByText("(123) 456-7890")).toBeInTheDocument();
      expect(country()).toBe("United States +1");
      // The code stands before the number, not on the select.
      expect(screen.getByText("+1")).toBeInTheDocument();
    });

    it("has the grouping for its placeholder, said to a screen reader too", () => {
      render(<Input type="tel" defaultCountry="PT" />);

      // The input has none of its own, so the two never stand over each other.
      expect(field()).not.toHaveAttribute("placeholder");
      expect(screen.getByText("123 456 789")).toBeInTheDocument();
      expect(field()).toHaveAccessibleDescription("Format: +351 123 456 789");

      fireEvent.change(countrySelect(), { target: { value: "US" } });
      expect(field()).toHaveAccessibleDescription("Format: +1 (123) 456-7890");
    });

    it("replaces a selection with the digits pasted into it", () => {
      render(<Input type="tel" defaultValue="+351912345678" />);
      const input = field();
      input.focus();
      input.setSelectionRange(4, 7);

      paste(input, "111");

      expect(input).toHaveValue("912 111 678");
    });

    it("shapes the number as typed and hands it on in E.164", () => {
      const onValueChange = vi.fn<(value: string, details: PhoneValueDetails) => void>();
      render(<Input type="tel" defaultCountry="PT" onValueChange={onValueChange} />);

      fireEvent.change(field(), { target: { value: "91234567" } });
      expect(field()).toHaveValue("912 345 67");
      expect(onValueChange.mock.lastCall?.[1].complete).toBe(false);

      fireEvent.change(field(), { target: { value: "912 345 678" } });
      expect(field()).toHaveValue("912 345 678");
      const [value, details] = onValueChange.mock.lastCall ?? [];
      expect(value).toBe("+351912345678");
      expect(details?.country?.code).toBe("PT");
      expect(details?.national).toBe("912345678");
      expect(details?.complete).toBe(true);
    });

    it("keeps the caret after a digit typed mid-number", () => {
      render(<Input type="tel" defaultValue="+351912345678" />);
      const input = field();
      input.focus();

      // A 0 typed after "912 3": the browser shows it in place, the caret just after it.
      fireEvent.change(input, {
        target: { value: "912 3045 678", selectionStart: 6, selectionEnd: 6 },
      });

      expect(input).toHaveValue("912 304 567");
      expect(input.selectionStart).toBe(6);
    });

    it("reads a pasted number back and switches to its country", () => {
      const onCountryChange = vi.fn();
      const onValueChange = vi.fn();
      render(
        <Input
          type="tel"
          onCountryChange={onCountryChange}
          onValueChange={onValueChange}
        />,
      );

      paste(field(), "00 44 (7911) 123-456");

      expect(field()).toHaveValue("7911 123456");
      expect(country()).toBe("United Kingdom +44");
      expect(onCountryChange).toHaveBeenCalledWith("GB");
      expect(onValueChange).toHaveBeenLastCalledWith("+447911123456", expect.anything());
    });

    it("keeps a code not in the list as plain digits", () => {
      const onValueChange = vi.fn();
      render(<Input type="tel" onValueChange={onValueChange} />);

      paste(field(), "+381 64 123 4567");

      expect(field()).toHaveValue("+381641234567");
      expect(country()).toBe("Other");
      expect(onValueChange).toHaveBeenLastCalledWith("+381641234567", {
        country: null,
        national: "381641234567",
        complete: true,
      });
    });

    it("shows the value it is given, and only that", () => {
      const { rerender } = render(<Input type="tel" value="+12125551234" />);
      expect(field()).toHaveValue("(212) 555-1234");

      fireEvent.change(field(), { target: { value: "(212) 555-12349" } });
      expect(field()).toHaveValue("(212) 555-1234");

      rerender(<Input type="tel" value="+33612345678" />);
      expect(field()).toHaveValue("6 12 34 56 78");
      expect(country()).toBe("France +33");
    });

    it("offers only the countries it is given, in their order, and countries of your own", () => {
      render(
        <Input
          type="tel"
          countries={[
            "pt",
            "BR",
            { code: "GR", name: "Greece", dial: "30", mask: "### ### ####" },
          ]}
        />,
      );
      expect(options()).toEqual(["Portugal +351", "Brazil +55", "Greece +30"]);
      expect(country()).toBe("Portugal +351");
    });

    it("stays focused while its country is picked, so the label stays up", () => {
      const { container } = render(<Input type="tel" />);
      const root = container.querySelector(".input");

      act(() => {
        field().focus();
      });
      expect(root).toHaveAttribute("data-focused");
      act(() => {
        countrySelect().focus();
      });
      expect(root).toHaveAttribute("data-focused");
      fireEvent.change(countrySelect(), { target: { value: "DE" } });
      expect(field()).toHaveFocus();
      expect(root).toHaveAttribute("data-focused");

      act(() => {
        field().blur();
      });
      expect(root).not.toHaveAttribute("data-focused");
    });

    it("picks a country from the device's own list, and sends focus on to the number", () => {
      const onCountryChange = vi.fn();
      render(
        <Input
          type="tel"
          defaultValue="+12125551234"
          onCountryChange={onCountryChange}
        />,
      );

      fireEvent.change(countrySelect(), { target: { value: "GB" } });

      expect(onCountryChange).toHaveBeenCalledWith("GB");
      expect(country()).toBe("United Kingdom +44");
      // The digits typed so far stay, shaped for the new country, and typing carries on there.
      expect(field()).toHaveValue("2125 551234");
      expect(field()).toHaveFocus();
    });

    it("shows an error under the field and marks it wrong", () => {
      render(<Input type="tel" error="Enter the whole number" />);

      expect(field()).toHaveAttribute("aria-invalid", "true");
      expect(field()).toHaveAccessibleDescription(
        "Format: +1 (123) 456-7890 Enter the whole number",
      );
    });

    it("takes no input while disabled", () => {
      render(<Input type="tel" disabled />);

      expect(field()).toBeDisabled();
      expect(countrySelect()).toBeDisabled();
    });

    it("keeps its country on a read-only field, and takes no paste", () => {
      const onValueChange = vi.fn();
      render(
        <Input
          type="tel"
          readOnly
          defaultValue="+12125551234"
          onValueChange={onValueChange}
        />,
      );

      expect(countrySelect()).toBeDisabled();
      paste(field(), "+44 7911 123456");
      expect(field()).toHaveValue("(212) 555-1234");
      expect(country()).toBe("United States +1");
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("carries the E.164 number in a form under its name", () => {
      const { container } = render(
        <Input type="tel" name="phone" defaultValue="+351912345678" />,
      );

      expect(container.querySelector("input[type=hidden]")).toHaveValue("+351912345678");
    });

    it("sends the number with the form it names, and not while disabled", () => {
      const { container, rerender } = render(
        <Input type="tel" name="phone" form="sign-up" defaultValue="+351912345678" />,
      );
      const hidden = () => container.querySelector("input[type=hidden]");
      expect(hidden()).toHaveAttribute("form", "sign-up");
      expect(hidden()).not.toBeDisabled();

      rerender(
        <Input
          type="tel"
          name="phone"
          form="sign-up"
          defaultValue="+351912345678"
          disabled
        />,
      );
      expect(hidden()).toBeDisabled();
    });

    it("speaks the words it is given, and keeps the rest", () => {
      render(<Input type="tel" label="Telemóvel" />);

      expect(screen.getByRole("textbox", { name: "Telemóvel" })).toBeInTheDocument();
      expect(countrySelect()).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
      const { container } = render(<Input type="tel" error="Enter the whole number" />);
      await expectNoA11yViolations(container);
    });
  });
});

describe("Input sounds", () => {
  const press = (target: Element) => {
    fireEvent.pointerDown(target, { button: 0, isPrimary: true });
  };

  it("sounds the tap that takes the field once, and its clear button with the cancel tick", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    render(
      <SoundContext.Provider value={player}>
        <Input label="Name" clearable defaultValue="Ada" />
      </SoundContext.Provider>,
    );
    const field = screen.getByRole("textbox");
    press(field);
    expect(player.play).toHaveBeenLastCalledWith("switch", { on: true });
    act(() => {
      field.focus();
    });
    player.play.mockClear();
    // Taps that only move the caret are quiet.
    press(field);
    expect(player.play).not.toHaveBeenCalled();
    // The cross sounds its own tick, not the field's.
    press(screen.getByRole("button", { name: "Clear" }));
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(player.play.mock.calls[0]?.[0]).toBe("tap-cancel");
  });

  it("plays the same click for a phone's country, on its press and on a pick", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    render(
      <SoundContext.Provider value={player}>
        <Input type="tel" />
      </SoundContext.Provider>,
    );
    const country = screen.getByRole("combobox", { name: "Country" });
    press(country);
    // The press is the country's own: the field's tap does not sound over it.
    expect(player.play.mock.calls).toEqual([["switch", { on: true }]]);
    fireEvent.change(country, { target: { value: "PT" } });
    expect(player.play.mock.calls).toEqual([
      ["switch", { on: true }],
      ["switch", { on: true }],
    ]);
  });

  it("tells the eye's switch which way it goes: on to show the password, off to hide it", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    render(
      <SoundContext.Provider value={player}>
        <Input type="password" defaultValue="secret-words" />
      </SoundContext.Provider>,
    );
    press(screen.getByRole("button", { name: "Show password" }));
    fireEvent.click(screen.getByRole("button", { name: "Show password" }), { detail: 1 });
    press(screen.getByRole("button", { name: "Hide password" }));
    expect(player.play.mock.calls).toEqual([
      ["switch", { on: true }],
      ["switch", { on: false }],
    ]);
  });

  it("is quiet with sound off, and on a disabled field", () => {
    const player = { play: vi.fn(), warm: vi.fn() };
    const { rerender } = render(
      <SoundContext.Provider value={player}>
        <Input label="Name" sound={false} />
      </SoundContext.Provider>,
    );
    press(screen.getByRole("textbox"));
    rerender(
      <SoundContext.Provider value={player}>
        <Input label="Name" disabled />
      </SoundContext.Provider>,
    );
    press(screen.getByRole("textbox"));
    expect(player.play).not.toHaveBeenCalled();
  });
});
