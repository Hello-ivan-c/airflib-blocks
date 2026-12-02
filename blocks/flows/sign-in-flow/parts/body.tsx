/**
 * Sign in flow's body: what stands under a page's title. Two screens of one page (the password,
 * then its second code) change here alone, the same way pages do, while the title and the back
 * button stay still.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
"use client";

import type { ReactNode } from "react";

import { useScreenSwap } from "../../../lib/use-screen-swap";
import type { SignInFlowScreen } from "../sign-in-flow.types";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";

// ── Part ──────────────────────────────────

interface SignInFlowBodyProps {
  screen: SignInFlowScreen;
  /** The screens from first to last: a later one comes in forward, an earlier one, back. */
  order: readonly SignInFlowScreen[];
  /** A request of this screen's button is out: all but the button fades and takes no press. */
  held: boolean;
  children: ReactNode;
}

export function SignInFlowBody({ screen, order, held, children }: SignInFlowBodyProps) {
  const { arriving, leaving, clear, way, arrived } = useScreenSwap<
    SignInFlowScreen,
    HTMLDivElement
  >(screen, order);
  return (
    <div className={`${PREFIX}__body-window`}>
      {/* The body that is leaving, kept as it was drawn until it has drifted out. */}
      <div
        className={`${PREFIX}__leaving`}
        ref={leaving}
        aria-hidden="true"
        inert
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) clear();
        }}
      />
      <div
        key={screen}
        ref={arriving}
        className={`${PREFIX}__body`}
        data-held={held ? "" : undefined}
        data-way={way ?? undefined}
        onAnimationEnd={arrived}
      >
        {children}
      </div>
    </div>
  );
}
