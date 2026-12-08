/**
 * Sign in flow's providers: a button for each (Apple, Google, single sign-on) above the field,
 * the words of one that did not open, and the "or" that parts them from the field. A button waits
 * while its provider opens and keeps the check once it has.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
"use client";

import type { ComponentType } from "react";

import type { AuthPress } from "../../../lib/use-auth-sounds";
import { ProviderMark } from "../../../lib/provider-marks";
import type { ProviderSignIn } from "../../../lib/use-provider-sign-in";
import { WaitCheck } from "../../../lib/wait-check";
import type {
  SignInFlowButtonProps,
  SignInFlowLabels,
  SignInFlowProvider,
} from "../sign-in-flow.types";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";

// ── Part ──────────────────────────────────

interface SignInFlowProvidersProps {
  /** Yours, or the flow's own. */
  Button: ComponentType<SignInFlowButtonProps>;
  providers: readonly SignInFlowProvider[];
  /** Which is opening, which has opened, and why the last one did not. */
  signIn: ProviderSignIn<SignInFlowProvider>;
  /** A provider or a request of the form is under way: the buttons ignore presses. */
  resting: boolean;
  text: SignInFlowLabels;
  press: AuthPress;
  /** A provider's check starts to be drawn, in so many milliseconds. */
  onLanding: (drawnInMs: number) => void;
}

export function SignInFlowProviders({
  Button,
  providers,
  signIn,
  resting,
  text,
  press,
  onLanding,
}: SignInFlowProvidersProps) {
  const { opening, opened, error } = signIn;
  const each = [...new Set(providers)];
  return (
    <>
      <div
        className={`${PREFIX}__providers`}
        role="group"
        aria-label={text.providers}
        // Several stand in a row as marks alone; a single one has room for its words.
        data-layout={each.length > 1 ? "row" : "single"}
      >
        {each.map((provider) => {
          const current = opening === provider || opened === provider;
          return (
            // The flow's own cell fades a provider that waits on another: any button does.
            <div
              key={provider}
              className={`${PREFIX}__provider-cell`}
              data-held={resting && !current ? "" : undefined}
            >
              <Button
                kind="provider"
                type="button"
                // While one opens, all stay focusable (the keyboard keeps its place) and ignore presses.
                aria-disabled={resting ? true : undefined}
                aria-busy={opening === provider ? true : undefined}
                onClick={() => {
                  signIn.open(provider);
                }}
                {...press}
              >
                <span
                  className={`${PREFIX}__inside`}
                  data-provider={provider}
                  data-wait={current ? "" : undefined}
                >
                  {/* The mark and what stands in for it while the provider opens share one place. */}
                  <span className={`${PREFIX}__glyph`}>
                    <ProviderMark provider={provider} className={`${PREFIX}__mark`} />
                    <WaitCheck
                      prefix={PREFIX}
                      state={
                        opening === provider
                          ? "spin"
                          : opened === provider
                            ? "done"
                            : "rest"
                      }
                      onLanding={onLanding}
                    />
                  </span>
                  <span className={`${PREFIX}__provider-label`}>{text[provider]}</span>
                </span>
              </Button>
            </div>
          );
        })}
      </div>
      {error === false ? null : (
        <p key={error} className={`${PREFIX}__error`} data-place="providers" role="alert">
          {error}
        </p>
      )}
      <p className={`${PREFIX}__or`}>{text.or}</p>
    </>
  );
}
