# How Word reel works

**Reel.** Your words (`items`; sample city names until you pass them), one at a time in big type. The reel is its own button, named `pressLabel` ("Spin") for screen readers. Inside the window, a column of words moves by `--word-reel-offset`, counted in words; the first word is repeated at the end, so the wrap from last to first has no jump. A `requestAnimationFrame` loop writes that one property; React renders only when it is pressed, starts or stops. The next roll starts from the word on show.

**Direction.** `direction="down"` (default) brings the words in from the top, like a drum turning towards you: the column runs backwards and moves down. `"up"` moves them from the bottom to the top.

**Edge.** The window is the word's line plus a soft edge above and below, under a fixed mask, so words fade in and out as on a drum. Lines are tall enough that a neighbour's descenders never reach into the window, and the clip is the same rolling and at rest, so landing never snaps.

**Pushing.** A press turns it, as a hand would: it picks up to 9 words a second in about a fifth of a second. Each further press, while it spins or while it is landing, adds a little speed, up to 20 words a second, and friction takes the extra back over a second or two.

**Landing.** `spinMs` after the last press it takes aim at `result` (or any word but the one on show, each as likely) and slows onto it, always in 1.8 s: a roll lasts as long for three words as for three hundred. It leaves at exactly the speed it had, so it slows down and never lurches. The word it lands on is put into the column where it will stop, out of sight; a list of a few words goes round the column more than once. Each word that passes calls `useSound("scrub")` and each press `useSound("tap")`. It comes silent: put your own in `YOUR_SOUND` in `lib/use-sound.tsx`.

**From outside.** Pass `rolling` to start it yourself, and `result` once your app has picked the word. It is one of `items`. `result={null}` keeps it spinning while you fetch. `onLand` fires with the word, then `onRollingChange(false)`. With `bare`, the press and the big type go and only the rolling word remains, in the type of whatever holds it (as in Search screen's `inspire` slot, where it picks a place).

**Reduced motion.** No reel and no pushing: the word simply appears once it is known. A visually hidden status line tells screen readers `rollingLabel` ("Picking…" by default), then the word.
