# How Likes counter works

**One button.** A heart and a number. A tap likes it and the number goes up by one, another takes the like back. It starts at 999 as a sample, so the first tap shows a whole carry: 999 → 1,000. Pass your own with `defaultCount` and `defaultLiked`; both are read once, when it mounts, and the count includes this person's own like.

**The heart.** It has weight. Under the finger it sinks softly; let go, it rises past its size, comes down a hair under it and settles, on one spring (`usePressSpring`), so a second tap in the middle carries on from where it is, as fast as it moves. Taking a like back throws it far more softly.

**The roll.** Each digit is a drum that only turns the way the number moved: up, a 9 becomes 0 from below; down, the same road back. The places start one after another from the left, with a soft overshoot and a short dip of opacity travelling along. A new place (the 1 and the comma of 1,000) opens its own width and rolls in; one that goes folds its width away, so nothing beside the counter jumps. Tap again in the middle of a roll and the drums turn round where they are. A number that changes from outside rolls the same way.

**Saving it.** `onLikedChange(liked)` is where you call your server. The tap shows at once. Return the promise: if the newest rejects, the counter goes back by itself to what your server last took (an older request failing after a newer tap changes nothing). `fetch` rejects only when the network fails, so throw on a response that is not ok. With no promise there is nothing to take back. Going back fires neither `onCountChange` nor `onLikedChange`.

**Controlled.** Pass `count` and `liked` to keep both yourself, and change both on a tap (`onCountChange`, `onLikedChange`): a controlled counter shows only what you pass, so you take back a refused like too.

**Numbers.** `locale` writes the separators ("1,000", "1.000", "1 000"), always in 0–9. `compact` writes short forms (1.2K, 3.4M): then most taps change nothing you can see but the heart.

**Look.** It takes the colour and font of the text around it. `size` is the heart in pixels and the number follows; the touch area never goes under 44 px. `--likes-counter-liked` colours a liked heart, for a red one say. Under a mouse a plate grows behind it.

**Your sound.** A press calls `useSound("tap")` to like and `useSound("tap-cancel")` to take it back, silent as shipped; `sound={false}` skips them.

**What it needs around it.** Nothing. It is an inline button as wide as its number, opening to that width as the number grows.

**Accessibility.** A real button with `aria-pressed`, named by `label` and the number ("Like, 1,000"); the drums are hidden from screen readers. Give each a fuller `label` where several stand on one page ("Like Lisbon"). With reduced motion the heart stays still and the number changes at once.
