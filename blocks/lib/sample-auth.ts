/**
 * sampleAuth: a stand-in backend, so a sign-in flow works out of the box before an app passes its
 * own requests. It waits a moment and accepts everything, but a code of zeros, so the wrong-code
 * look can be seen. Replace each with a call to your own endpoint.
 * Docs: https://airflib.com/docs/lib#sample-auth
 */

import type { AuthBackend } from "./use-auth-road";

/** How long the sample pretends to wait for a server. */
const SAMPLE_LATENCY_MS = 700;
/** The one code the sample refuses: every character a zero. */
const REFUSED_CODE = /^0+$/;

function answered<Answer>(answer: Answer): Promise<Answer> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(answer);
    }, SAMPLE_LATENCY_MS);
  });
}

export const SAMPLE_AUTH: AuthBackend = {
  onSignIn: () => answered(undefined),
  onSignUp: () => answered(undefined),
  onSendCode: () => answered(undefined),
  onVerify: ({ code }) =>
    answered(REFUSED_CODE.test(code) ? { error: "That code is not right" } : undefined),
  onResetPassword: () => answered(undefined),
};
