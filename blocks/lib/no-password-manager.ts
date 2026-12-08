/**
 * NO_PASSWORD_MANAGER: attributes for a field that is no part of signing in (a search, a place, a
 * filter). Password managers guess from a field's look, and some offer their icon and a saved
 * login in any text field, over its own controls. Each reads its own opt-out, so a field that
 * wants none of them carries all four; `autoComplete="off"` alone does not stop them.
 * Never put it on a login, password or one-time code field: there the manager is the user's help.
 * Docs: https://airflib.com/docs/lib#no-password-manager
 */
export const NO_PASSWORD_MANAGER = {
  /** LastPass. */
  "data-lpignore": "true",
  /** 1Password. */
  "data-1p-ignore": "true",
  /** Bitwarden. */
  "data-bwignore": "true",
  /** Dashlane. */
  "data-form-type": "other",
} as const;
