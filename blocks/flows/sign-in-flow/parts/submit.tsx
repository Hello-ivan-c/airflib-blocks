/**
 * Sign in flow's main button, the one a screen is passed by, drawn by the `button` slot: the flow
 * places it and unfolds it, and puts its words and spinner inside. While your backend is asked it
 * spins; the spinner's own line then lies down as a check, and the check leaves with the screen.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
"use client";

import type { ComponentType } from "react";

import type { AuthPress } from "../../../lib/use-auth-sounds";
import { WaitCheck } from "../../../lib/wait-check";
import type { SignInFlowButtonProps } from "../sign-in-flow.types";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";

// ── Part ──────────────────────────────────

interface SignInFlowSubmitProps {
  /** Yours, or the flow's own. */
  Button: ComponentType<SignInFlowButtonProps>;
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
  Button,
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
      {/* The flow's own frame unfolds and leaves, so any button does, whatever its own styles. */}
      <div
        className={`${PREFIX}__unfold`}
        data-unfolds={unfolds}
        inert={unfolds === "out"}
      >
        <Button
          kind="main"
          type="submit"
          disabled={!ready}
          aria-busy={state === "rest" ? undefined : true}
          {...press}
        >
          <span className={`${PREFIX}__inside`} data-state={state}>
            <span className={`${PREFIX}__button-label`}>{words}</span>
            <WaitCheck
              prefix={PREFIX}
              state={state}
              brisk={moving}
              onLanding={onLanding}
            />
          </span>
        </Button>
      </div>
    </div>
  );
}
