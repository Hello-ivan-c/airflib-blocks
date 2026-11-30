# How Locate button works

**Phases.** The button walks through its phases, set on the button and the icon as `data-phase`: `idle`, `locating` while your `onLocate` is pending, and `found` for a moment once it answers. Then it is back at rest, ready again. A lookup that rejects or throws is never silent: the line under the title says so for a few seconds, `denied` ("Location access is off") when the browser was refused the location (a `GeolocationPositionError` with `PERMISSION_DENIED`), `failed` ("Couldn't find you. Try again") for anything else, and a press tries again at once. The arrow stays at rest meanwhile. The phases live in the shared `useLocate` hook.

**Dots.** A `locating` label that ends in an ellipsis (`…` or `...`) ends in three dots that run in one after another while it looks, so the wait reads as progress; each keeps its room, and with reduced motion all three stand. A label without one just stands.

**Press.** The row takes a faint fill while pressed (`--locate-button-pressed`). On a button that stands alone set `--locate-button-pressed-scale` to about `0.97`: it sinks whole, and still takes a tap at its very edge.

**Icon.** It is drawn in the title's colour unless you set `--locate-button-icon`: on a tile in a brand colour set that one, so the title keeps its own. The arrow and the pin are one outline with the same points, so one turns into the other. Looking, the arrow rocks to and fro like a balance: a soft spring trailing an even swing, so it moves with weight and never jerks. Found, a magnet below pulls it down; it runs a little past by its own weight, comes back to point straight at you, and its notched tail rounds into the pin's head. Going back, the pin drops, turning back into the arrow on the way, and the arrow swings home, rocking a little before it settles. All of it is physics in one frame loop that writes to the SVG directly: React renders only when the phase changes, and an interrupted move carries on from its current speed.

**Your sound.** A press calls `useSound("tap")`; found, `useSound("found")` as the arrow starts down; it is fully a pin 0.7–0.85 s later (at once with reduced motion). It comes silent: put your own in `YOUR_SOUND` in `lib/use-sound.tsx`; `sound={false}` skips the calls.

**From outside.** The simple way: `onLocate` returns a value or a promise (the device position, an IP guess, a saved place) and the button runs itself; `onLocated` fires with the answer (not for an `undefined` one). Or drive it from your own events with `phase`: `"locating"` when you start looking, `"found"` when you have the place, `"denied"` or `"failed"` when the lookup did not work, `"idle"` when you are done. The press is then yours, through `onClick`. While busy the button stays focusable (`aria-disabled`) and ignores presses; the note under the title is a polite live region, so screen readers hear "Finding you" and then "Found you".

**Reduced motion.** No sway: the arrow becomes the pin, and back, at once.
