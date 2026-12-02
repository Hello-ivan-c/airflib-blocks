/**
 * Sign in flow's button: the one a screen is passed by. While your backend is asked it spins; the
 * spinner's own line then lies down as a check, and the check is what leaves with the screen.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
"use client";

import type { AuthPress } from "../../../lib/use-auth-sounds";
import { WaitCheck } from "../../../lib/wait-check";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";

// ── Part ──────────────────────────────────

interface SignInFlowSubmitProps {
  words: string;
  /** Off, the button takes no press: the field above it is not filled yet. */
  ready: boolean;
  /** Resting, waiting for an answer, or answered well. */
  state: "rest" | "spin" | "done";
  /** The answer leads to a next screen: the check is drawn briskly, and the button sets off. */
  moving: boolean;
  /** The first screen's button comes out as the field is used, and leaves when it is left empty. */
  unfolds?: "in" | "out" | undefined;
  press: AuthPress;
  /** The check starts to be drawn, in so many milliseconds. */
  onLanding: (drawnInMs: number) => void;
}

export function SignInFlowSubmit({
  words,
  ready,
  state,
  moving,
  unfolds,
  press,
  onLanding,
}: SignInFlowSubmitProps) {
  return (
    // As screens change the button moves ahead of its screen, and the rest follows: it sets off
    // as its check starts to draw, a beat before the screen does.
    <div className={`${PREFIX}__lead`} data-went={moving ? "" : undefined}>
      <button
        className={`${PREFIX}__button`}
        type="submit"
        disabled={!ready}
        aria-busy={state === "rest" ? undefined : true}
        data-unfolds={unfolds}
        inert={unfolds === "out"}
        {...press}
      >
        <span className={`${PREFIX}__button-label`}>{words}</span>
        <WaitCheck prefix={PREFIX} state={state} brisk={moving} onLanding={onLanding} />
      </button>
    </div>
  );
}
