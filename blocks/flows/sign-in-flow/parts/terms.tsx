/**
 * Sign in flow's terms line: signing up, the words under the first screen's button that say the
 * person agrees to your terms and privacy policy, linking both. Each opens in a new tab: leaving
 * the page would lose what the person has typed.
 * Docs: https://airflib.com/flows/sign-in-flow
 */
import type { ReactNode } from "react";

import { fillLabel } from "../../../lib/auth-labels";
import type { SignInFlowLabels } from "../sign-in-flow.types";

// ── Constants ─────────────────────────────

const PREFIX = "sign-in-flow";

// ── Part ──────────────────────────────────

interface SignInFlowTermsProps {
  text: SignInFlowLabels;
  termsHref: string;
  privacyHref: string;
}

export function SignInFlowTerms({ text, termsHref, privacyHref }: SignInFlowTermsProps) {
  return (
    <p className={`${PREFIX}__terms`}>
      {fillLabel<ReactNode>(text.agree, {
        terms: (
          <a key="terms" href={termsHref} target="_blank" rel="noopener noreferrer">
            {text.terms}
          </a>
        ),
        privacy: (
          <a key="privacy" href={privacyHref} target="_blank" rel="noopener noreferrer">
            {text.privacy}
          </a>
        ),
      })}
    </p>
  );
}
