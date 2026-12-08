/**
 * Sign in flow's own button, the one in its `button` slot unless you pass yours: the main button
 * in the ink, a provider's in the quiet fill, each giving a little under a press.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
import type { SignInFlowButtonProps } from "../sign-in-flow.types";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";

// ── Part ──────────────────────────────────

export function SignInFlowButton({ kind, children, ...rest }: SignInFlowButtonProps) {
  return (
    <button
      className={kind === "main" ? `${PREFIX}__button` : `${PREFIX}__provider`}
      {...rest}
    >
      {children}
    </button>
  );
}
