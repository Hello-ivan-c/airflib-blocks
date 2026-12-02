/**
 * fieldIcons: the small line icons a form's fields lead with: an envelope for an email, a phone
 * for a number, a lock for a password. Inline SVG in the field's ink (`currentcolor`), decorative:
 * the field's label names it.
 * Docs: https://airflib.com/docs/lib#field-icons
 */

// ── Constants ─────────────────────────────

const ICON_PX = 20;
const VIEW = 24;
/** The phone is drawn this wide in the icons' 24-wide view. */
const PHONE_VIEW_WIDTH = 14;

const ICON = {
  width: ICON_PX,
  height: ICON_PX,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentcolor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

// ── Icons ─────────────────────────────────

export function MailIcon() {
  return (
    <svg {...ICON}>
      <path
        transform="translate(12 12) scale(0.92) translate(-12 -12)"
        d="m3 8 5.45 3.63c1.28.86 1.92 1.29 2.62 1.45.61.15 1.25.15 1.86 0 .7-.16 1.34-.59 2.62-1.45L21 8M6.2 19h11.6c1.12 0 1.68 0 2.1-.22.38-.19.69-.5.88-.87.22-.43.22-.99.22-2.11V8.2c0-1.12 0-1.68-.22-2.1a2 2 0 0 0-.88-.88C19.48 5 18.92 5 17.8 5H6.2c-1.12 0-1.68 0-2.1.22a2 2 0 0 0-.88.87C3 6.52 3 7.08 3 8.2v7.6c0 1.12 0 1.68.22 2.1.19.38.5.69.87.88.43.22.99.22 2.11.22Z"
      />
    </svg>
  );
}

/**
 * A phone seen from the front. Narrower than the other icons, its box is cut to the drawing's
 * width, so it stands at the field's inset and as near its label as they do.
 */
export function PhoneIcon() {
  return (
    <svg {...ICON} width={ICON_PX * (PHONE_VIEW_WIDTH / VIEW)} viewBox="5 0 14 24">
      <rect x="7" y="3.5" width="10" height="17" rx="2" />
      <path d="M11.2 17.6h1.6" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg {...ICON}>
      <path d="M7 10.03c.47-.03 1.05-.03 1.8-.03h6.4c.75 0 1.33 0 1.8.03m-10 0c-.59.04-1.01.12-1.36.3-.57.29-1.03.74-1.31 1.31C4 12.28 4 13.12 4 14.8v1.4c0 1.68 0 2.52.33 3.16.28.57.74 1.03 1.31 1.31.64.33 1.48.33 3.16.33h6.4c1.68 0 2.52 0 3.16-.33.57-.28 1.03-.74 1.31-1.31.33-.64.33-1.48.33-3.16v-1.4c0-1.68 0-2.52-.33-3.16a3 3 0 0 0-1.31-1.31c-.35-.18-.77-.26-1.36-.3m-10 0V8a5 5 0 0 1 10 0v2.03" />
    </svg>
  );
}
