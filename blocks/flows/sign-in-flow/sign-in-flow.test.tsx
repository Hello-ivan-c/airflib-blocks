import { expectNoA11yViolations } from "@airflib/test-utils";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  SignInFlow,
  type SignInFlowButtonProps,
  type SignInFlowCodeProps,
  type SignInFlowFieldProps,
  type SignInFlowProps,
} from ".";

/** A right code stays in view for about a second before the road moves on. */
const AFTER_CODE = { timeout: 3000 };
const ACCOUNT = { identifier: "ada@example.com", kind: "email" };

/** Stand-ins for the parts: the scenario is the flow's, whatever draws the fields. */
function OwnField({ type, label, value, onValueChange, error }: SignInFlowFieldProps) {
  // A field of your own only shows itself refused: the flow says why, under it.
  return (
    <label>
      {label}
      <input
        type={type}
        value={value}
        aria-invalid={error}
        onChange={(event) => {
          onValueChange(event.target.value, event.target.value.length > 3);
        }}
      />
    </label>
  );
}

function OwnCode({
  onComplete,
  error,
  success,
  resend,
  onResend,
  radius,
}: SignInFlowCodeProps) {
  return (
    <div data-testid="code" data-radius={radius}>
      <button
        type="button"
        onClick={() => {
          onComplete("482913");
        }}
      >
        Enter code
      </button>
      {resend ? (
        <button type="button" onClick={onResend}>
          Send again
        </button>
      ) : null}
      {error === false ? null : <span role="alert">{error}</span>}
      {typeof success === "string" ? <span>{success}</span> : null}
    </div>
  );
}

/** A button of your own: the flow's props on a real button, the flow's words and spinner inside. */
function OwnButton({ kind, children, ...rest }: SignInFlowButtonProps) {
  return (
    <button data-own={kind} {...rest}>
      {children}
    </button>
  );
}

function renderFlow(props: SignInFlowProps = {}) {
  const backend = {
    onSignIn: vi.fn(() => Promise.resolve()),
    onSignUp: vi.fn(() => Promise.resolve()),
    onSendCode: vi.fn(() => Promise.resolve()),
    onVerify: vi.fn(() => Promise.resolve()),
    onResetPassword: vi.fn(() => Promise.resolve()),
    onDone: vi.fn(),
  };
  render(
    <SignInFlow
      slots={{ field: OwnField, code: OwnCode }}
      sound={false}
      {...backend}
      {...props}
    />,
  );
  return backend;
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

async function passStart(email = ACCOUNT.identifier) {
  type("Email", email);
  press("Continue");
  await screen.findByLabelText("Password");
}

describe("SignInFlow", () => {
  it("renders the first screen with no props: providers and a field, its button not yet out", () => {
    const { container } = render(<SignInFlow />);

    expect(container.firstElementChild).toHaveClass("sign-in-flow");
    expect(container.firstElementChild).toHaveAttribute("data-flow", "sign-in-flow");
    expect(screen.getByRole("form", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Apple" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Email" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("merges className, forwards props, and shares the radius through the token", () => {
    render(<SignInFlow className="custom" radius={20} data-testid="flow" />);

    const flow = screen.getByTestId("flow");
    expect(flow).toHaveClass("sign-in-flow", "custom");
    expect(flow.style.getPropertyValue("--airflib-radius")).toBe("20px");
  });

  it("unfolds Continue while the field is entered, and folds it when left empty", () => {
    render(<SignInFlow />);
    const field = screen.getByRole("textbox", { name: "Email" });

    fireEvent.focus(field);
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();

    fireEvent.blur(field);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    fireEvent.change(field, { target: { value: "ada" } });
    fireEvent.blur(field);
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it("starts a provider's sign-in, and waits while it opens", async () => {
    let opened = (): void => undefined;
    const onProvider = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          opened = resolve;
        }),
    );
    render(<SignInFlow onProvider={onProvider} sound={false} />);
    const google = screen.getByRole("button", { name: "Continue with Google" });

    fireEvent.click(google);
    fireEvent.click(screen.getByRole("button", { name: "Continue with Apple" }));

    expect(onProvider).toHaveBeenCalledTimes(1);
    expect(onProvider).toHaveBeenCalledWith("google");
    expect(google).toHaveAttribute("aria-busy", "true");
    // No second sign-in beside the first: the field takes no typing meanwhile.
    expect(screen.getByRole("textbox", { name: "Email" })).toBeDisabled();
    opened();
    await waitFor(() => {
      expect(google).not.toHaveAttribute("aria-busy");
    });
  });

  it("draws the main button and each provider with your own, and the road keeps working", async () => {
    const backend = renderFlow({
      password: false,
      providers: ["google"],
      slots: { field: OwnField, code: OwnCode, button: OwnButton },
    });

    expect(screen.getByRole("button", { name: /Google/ })).toHaveAttribute(
      "data-own",
      "provider",
    );
    type("Email", ACCOUNT.identifier);
    const main = screen.getByRole("button", { name: "Continue" });
    expect(main).toHaveAttribute("data-own", "main");
    expect(main).toHaveAttribute("type", "submit");
    press("Continue");
    await waitFor(() => {
      expect(document.querySelector('[data-screen="code"]')).not.toBeNull();
    });
    expect(backend.onSendCode).toHaveBeenCalledWith({ ...ACCOUNT, purpose: "sign-in" });
  });

  it("marks a field that is not whole without words when its label is empty", () => {
    const backend = renderFlow({ password: false, labels: { invalidEmail: "" } });

    type("Email", "ada");
    press("Continue");

    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(backend.onSendCode).not.toHaveBeenCalled();
  });

  it("signs up when told so, with the terms line, and draws no switch of its own", () => {
    const { rerender } = render(<SignInFlow />);
    expect(screen.getByRole("form", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    // The terms line is yours to switch on.
    rerender(<SignInFlow mode="sign-up" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    rerender(<SignInFlow mode="sign-up" terms termsHref="/legal/terms" />);

    expect(screen.getByRole("form", { name: "Sign up" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
      "href",
      "/legal/terms",
    );
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );

    // Signing in shows it too: a code or a provider can make the account.
    rerender(<SignInFlow terms />);
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toBeInTheDocument();
  });

  it("refuses an email that is not whole, and asks nothing of the backend", () => {
    const backend = renderFlow({ password: false });

    type("Email", "ada");
    press("Continue");

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole email address");
    expect(backend.onSendCode).not.toHaveBeenCalled();
  });

  it("signs in with a password and ends the road", async () => {
    const backend = renderFlow();

    await passStart();
    type("Password", "lovelace");
    press("Sign in");

    await waitFor(() => {
      expect(screen.getByText("You are in")).toBeInTheDocument();
    });
    expect(backend.onSignIn).toHaveBeenCalledWith({ ...ACCOUNT, password: "lovelace" });
    expect(backend.onDone).toHaveBeenCalledWith({ ...ACCOUNT, mode: "sign-in" });
  });

  it("stays on the screen and shows the backend's refusal", async () => {
    renderFlow({ onSignIn: () => Promise.resolve({ error: "Wrong password" }) });

    await passStart();
    type("Password", "lovelace");
    press("Sign in");

    expect(await screen.findByText("Wrong password")).toHaveRole("alert");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("says something went wrong when the backend throws", async () => {
    renderFlow({
      onSignIn: () => {
        throw new Error("offline");
      },
    });

    await passStart();
    type("Password", "lovelace");
    press("Sign in");

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
  });

  it("holds the screen while a request is out: no step back beside it", async () => {
    let answer: () => void = () => undefined;
    const onSignIn = vi.fn(
      () =>
        new Promise<undefined>((resolve) => {
          answer = () => {
            resolve(undefined);
          };
        }),
    );
    renderFlow({ onSignIn });

    await passStart();
    type("Password", "lovelace");
    press("Sign in");

    const back = screen.getByRole("button", { name: "Back" });
    await waitFor(() => {
      expect(back).toBeDisabled();
    });
    expect(document.querySelector(".sign-in-flow__body")).toHaveAttribute("data-held");
    press("Back");
    expect(document.querySelector('[data-screen="password"]')).not.toBeNull();
    answer();
  });

  it("asks for a second code when the sign-in says so", async () => {
    const backend = renderFlow({
      onSignIn: () => Promise.resolve({ secondCode: true as const }),
    });

    await passStart();
    type("Password", "lovelace");
    press("Sign in");
    // The second code stands under the same title: only the flow says which screen it is.
    await waitFor(() => {
      expect(document.querySelector('[data-screen="two-factor"]')).not.toBeNull();
    });
    expect(screen.getByRole("button", { name: "Send again" })).toBeInTheDocument();
    press("Enter code");

    await waitFor(() => {
      expect(screen.getByText("You are in")).toBeInTheDocument();
    }, AFTER_CODE);
    expect(backend.onVerify).toHaveBeenCalledWith({
      ...ACCOUNT,
      code: "482913",
      purpose: "two-factor",
    });
  });

  it("hands its radius to the code field, for the corner of each box", async () => {
    renderFlow({ password: false, radius: 20 });

    type("Email", ACCOUNT.identifier);
    press("Continue");
    await waitFor(() => {
      expect(document.querySelector('[data-screen="code"]')).not.toBeNull();
    });

    expect(screen.getByTestId("code")).toHaveAttribute("data-radius", "20");
  });

  it("signs up: a new password, then a code to confirm", async () => {
    const backend = renderFlow({ mode: "sign-up" });

    await passStart();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    type("Password", "lovelace1843");
    press("Create account");
    await waitFor(() => {
      expect(document.querySelector('[data-screen="code"]')).not.toBeNull();
    });
    press("Send again");
    press("Enter code");

    await waitFor(() => {
      expect(screen.getByText("You are in")).toBeInTheDocument();
    }, AFTER_CODE);
    expect(backend.onSignUp).toHaveBeenCalledWith({
      ...ACCOUNT,
      password: "lovelace1843",
    });
    expect(backend.onSendCode).toHaveBeenCalledWith({ ...ACCOUNT, purpose: "sign-up" });
    expect(backend.onVerify).toHaveBeenCalledWith({
      ...ACCOUNT,
      code: "482913",
      purpose: "sign-up",
    });
    // The words stand for a moment before your app is told to move on.
    await waitFor(() => {
      expect(backend.onDone).toHaveBeenCalledWith({ ...ACCOUNT, mode: "sign-up" });
    }, AFTER_CODE);
  });

  it("without a password signs in by a code sent to the email", async () => {
    const backend = renderFlow({ password: false });

    type("Email", ACCOUNT.identifier);
    press("Continue");
    await waitFor(() => {
      expect(document.querySelector('[data-screen="code"]')).not.toBeNull();
    });
    press("Enter code");

    await waitFor(() => {
      expect(screen.getByText("You are in")).toBeInTheDocument();
    }, AFTER_CODE);
    expect(backend.onSendCode).toHaveBeenCalledWith({ ...ACCOUNT, purpose: "sign-in" });
    expect(backend.onSignIn).not.toHaveBeenCalled();
  });

  it("resets a forgotten password: where to send, the code, the new password", async () => {
    const backend = renderFlow();

    await passStart();
    press("Forgot password?");
    press("Send code");
    await waitFor(() => {
      expect(document.querySelector('[data-screen="reset-code"]')).not.toBeNull();
    });
    press("Enter code");
    await screen.findByRole("heading", { name: "Choose a new password" }, AFTER_CODE);
    type("Password", "newpassword1");
    press("Save password");

    await waitFor(() => {
      expect(screen.getByText("You are in")).toBeInTheDocument();
    });
    expect(backend.onSendCode).toHaveBeenCalledWith({ ...ACCOUNT, purpose: "reset" });
    expect(backend.onResetPassword).toHaveBeenCalledWith({
      ...ACCOUNT,
      code: "482913",
      password: "newpassword1",
    });
  });

  it("offers no reset when it is switched off, and goes back a screen", async () => {
    renderFlow({ reset: false });

    await passStart();
    expect(screen.queryByRole("button", { name: "Forgot password?" })).toBeNull();
    press("Back");

    await waitFor(() => {
      expect(screen.getByLabelText("Email")).toHaveValue(ACCOUNT.identifier);
    });
  });

  it("with either, switches between an email and a phone number, keeping what was typed", async () => {
    render(<SignInFlow identifier="either" />);
    type("Email", "ada@example.com");

    press("Use phone instead");

    expect(screen.getByRole("textbox", { name: "Phone number" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Phone number" })).toHaveFocus();
    // The old words roll out for a moment before only the new ones are left.
    await screen.findByRole("button", { name: "Use email instead" });
    press("Use email instead");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("ada@example.com");
  });

  it("says why a provider did not open, and lets the person try again", async () => {
    const onProvider = vi
      .fn()
      .mockResolvedValueOnce({ error: "Google sign-in was cancelled" })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(undefined);
    render(<SignInFlow onProvider={onProvider} />);
    const google = screen.getByRole("button", { name: "Continue with Google" });

    fireEvent.click(google);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Google sign-in was cancelled",
    );
    expect(google).not.toHaveAttribute("aria-busy");

    fireEvent.click(google);
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");

    fireEvent.click(google);
    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
    expect(onProvider).toHaveBeenCalledTimes(3);
  });

  it("shows the providers it is given, and none for an empty list", () => {
    const { rerender } = render(<SignInFlow providers={["sso"]} />);
    expect(screen.getByRole("button", { name: "Continue with SSO" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();

    rerender(<SignInFlow providers={[]} />);

    expect(screen.queryByRole("group", { name: "Sign-in options" })).toBeNull();
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
  });

  it("has no accessibility violations, on the first screen and on the password's", async () => {
    const { container } = render(<SignInFlow sound={false} />);
    await expectNoA11yViolations(container);

    fireEvent.change(screen.getByRole("textbox", { name: "Email" }), {
      target: { value: ACCOUNT.identifier },
    });
    press("Continue");
    await screen.findByLabelText("Password");

    await expectNoA11yViolations(container);
  });
});
