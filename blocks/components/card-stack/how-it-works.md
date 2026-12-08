# How Card stack works

**A deck you fling through.** The front card sits on top, and up to five more peek out behind it, each washed a little more toward the stage colour (in the flat deck, each is also a little lower and smaller). Drag the front card more than 48 px, or flick it, in any direction and the next one comes to the front (there is no swipe back; set `value` for that); let go sooner and it springs home. While it is pulled it tilts a little and the next card's text comes up. The cards take `--airflib-duration-medium` (480 ms unless you set it) to glide to their new places. The next card can be taken in hand at once, while the last one is still on its way: each leaving card moves on its own, so a quick run of flicks never loses one. The deck takes the touch for itself (`touch-action: none`), so a finger on it drags the card and never scrolls the page.

**Loop or knock-out.** `loop` (on by default) sends a swiped card to the back; off, it is thrown out, fading as it flies, and fades back in at the end. `onSwap` tells which card left, `onValueChange` which is in front now, and `onSettle` the front card's index once the cards have glided to their places (after a swipe, or a new `value`), read from the deck's own CSS time, so a longer theme time is waited for in full.

**Flat or isometric.** `layout` is flat (`"deck"`, default) or `"isometric"` (`angleX` -14, `angleY` -30 degrees), and morphs between them in 560 ms.

**Your cards.** Pass `items`; each has a unique `id`, a `title` and a `description`, and optionally an `accent`, an `image`, `stories` and `slides` (the last two are for what the card opens into; the deck shows the `image`). Left out, three sample plans show. `content` shows or hides each card's title and line.

**Colour from the photo.** A card with an `image` and no `accent` takes its accent from the photo. That fetches the image, so one from another site needs CORS, or a grey stands in.

**Opening a card.** A tap on the front card, or Enter or Space, calls `onOpen` with its index: open whatever is yours. Without `onOpen` a tap does nothing and Enter or Space swipes. A tap just after a swipe opens nothing until the swiped card has landed.

**Handing over to what opens.** The deck can stand in for something that opens out of its front card and folds back into it, such as Stories slider:

- `frontRef` is filled with the front card's element (the card's slot: its box, its transform and the perspective it is seen through), and moves to each new front card. Give it to whatever opens, as its `from`.
- `open` says something opened out of the front card owns the space: the front card hides at once (what opened starts exactly where it stood), the cards behind give way, and the deck takes no swipe, tap or key.
- `frontHidden` keeps the front card hidden while the rest of the deck is back: hold it on until what opened has landed back on the card, so one card and one shadow show at a time. Meanwhile a tap or Enter on it opens nothing, so a row folding back is never thrown open from halfway; the deck still takes swipes and arrow keys.

**Keys.** The right arrow swipes; Enter and Space open the front card, or swipe where nothing opens.

**Reduced motion.** A swiped card is neither lifted back through the deck nor thrown, the cards change places with no glide, and the layout changes at once; a dragged card still follows the finger.

**Sizes.** A card is drawn `--card-stack-scale` (0.85) as wide as `--card-stack-card-width` (280px), so 238 px, and 96 px shorter than `--card-stack-height` (360px), which leaves room for the cards peeking below. Its text is laid out at the full card width and scaled down with it, and its photo runs `--card-stack-photo-bleed` (60px) past each side, unseen: set both to match what the card opens into, and it opens without a reflow or a shift in the picture. `radius` (20, or the shared `--airflib-radius` when left out) rounds the cards. Each card has a thin line around it in its own accent (`--card-stack-edge-width`, 2px; `--card-stack-edge` sets one colour for all, and a width of 0 removes it), which keeps cards of alike pictures apart.

**What it needs around it.** It is as wide as its container, up to a card's width, and as tall as `--card-stack-height`. A thrown card flies past its sides without widening or scrolling the page (`contain: layout`). The cards behind the front one fade toward `--card-stack-ambient` (`--airflib-surface`, else a light grey): set it to your page's background. The keyboard focus ring round the front card takes `--airflib-text` (near black unless set) and `--airflib-surface`, so set those on a dark page.

**Your sound.** A press on the front card calls `useSound("switch")`, a swipe `useSound("swipe")`. It comes silent: put your own in `YOUR_SOUND` in `lib/use-sound.tsx`; `sound={false}` skips the calls.
