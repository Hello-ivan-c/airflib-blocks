/**
 * Sign in flow's own field, the one in its `field` slot unless you pass yours: Input, of the kind
 * asked for, saying when an email or a number is whole.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
"use client";

import { Input } from "../../../components/input";
import type { CSSVariables } from "../../../lib/css-variables";
import { LockIcon, MailIcon, PhoneIcon } from "../../../lib/field-icons";
import type { SignInFlowFieldProps } from "../sign-in-flow.types";

// ── Constants ─────────────────────────────

/** Something before the @, and a domain with a dot after it. Your backend has the last word. */
const WHOLE_EMAIL = /^\S+@\S+\.\S+$/;
/**
 * A field takes the focus as its screen appears. Never on the first screen as the page loads: a
 * person reaches every other screen by their own press, and the keyboard should already be up.
 */
const TAKES_FOCUS = { autoFocus: true } as const;
/** The field takes the flow's own field tokens, so the flow is themed in one place. */
const FIELD_LOOK: CSSVariables = {
  "--input-height": "var(--sign-in-flow-field-height)",
  "--input-type": "var(--sign-in-flow-field-type)",
  "--input-text": "var(--sign-in-flow-field-ink)",
  "--input-outline-width": "var(--sign-in-flow-field-edge)",
};

// ── Part ──────────────────────────────────

export function SignInFlowField({
  type,
  purpose,
  focused,
  onValueChange,
  ...rest
}: SignInFlowFieldProps) {
  const shared = { ...rest, style: FIELD_LOOK, ...(focused ? TAKES_FOCUS : {}) };
  if (type === "tel") {
    return (
      <Input
        {...shared}
        type="tel"
        leading={<PhoneIcon />}
        onValueChange={(value, details) => {
          onValueChange(value, details.complete);
        }}
      />
    );
  }
  if (type === "password") {
    return (
      <Input
        {...shared}
        type="password"
        leading={<LockIcon />}
        purpose={purpose}
        onValueChange={(value) => {
          onValueChange(value, value !== "");
        }}
      />
    );
  }
  return (
    <Input
      {...shared}
      type="email"
      leading={<MailIcon />}
      autoComplete="username"
      onValueChange={(value) => {
        onValueChange(value, WHOLE_EMAIL.test(value.trim()));
      }}
    />
  );
}
