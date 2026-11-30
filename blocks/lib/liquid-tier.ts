/**
 * glassTier: how the glass meets the page behind it in this browser.
 * - `lens`: the browser bends whatever lies behind, live (`backdrop-filter` with an SVG filter):
 *   Chrome, Edge, Opera, Samsung Internet and every Chromium browser on Android, Windows, macOS, Linux.
 * - `frost`: the browser frosts what lies behind, live, but lets nothing bend it (Safari on every
 *   device, every browser on iPhone, Firefox). There the glass is that live frost, a band along its
 *   edge frosted harder, and its thickness drawn as light (lib/liquid-gpu).
 * Docs: https://airflib.com/docs/lib#liquid-tier
 */

export type GlassTier = "lens" | "frost";

/** Only Chromium both reads SVG filters in `backdrop-filter` and exposes `userAgentData`. */
export function canBendBackdrop(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "userAgentData" in navigator &&
    typeof CSS !== "undefined" &&
    CSS.supports("backdrop-filter", "url(#liquid)")
  );
}

export function glassTier(): GlassTier {
  return canBendBackdrop() ? "lens" : "frost";
}
