# airflib

React drop-in-ready flows, components & interactions that AI could build with. Mobile and Desktop. Easy to tune in real time.

Try them live at [airflib.com](https://airflib.com).

## Blocks

### Flows

- **[Card browse flow](https://airflib.com/flows?b=card-browse-flow)**: Too many offers for too little room? A deck shows one at a time and makes choosing quick. Open a card for details. Loop or knock-out, flat or 3D.
- **[Mobile search flow](https://airflib.com/flows?b=mobile-search-flow)**: The whole of search on a phone: one line or two that fold as you scroll. Opens into a fullscreen or sheet search. Loading, error and offline covered.
- **[Sign in / Sign up](https://airflib.com/flows?b=sign-in-flow)**: Sign in and sign up in one form: providers, email or phone, password, codes, a forgotten password. Every step is a switch; every request is yours.

### Components

- **[Bot emotions and avatar](https://airflib.com/?b=agent-emotions)**: A character for your agent, built of parts you restyle or redraw one by one: thirty-one faces that turn into one another, talk, and never sit still.
- **[Card stack](https://airflib.com/?b=card-stack)**: A deck of cards you fling through: one offer in focus, the next a flick away. A swiped card goes to the back or flies out; flat or tilted in 3D.
- **[Code input](https://airflib.com/?b=code-input)**: One box per character for a one-time code: autofill rises in as a wave, a wrong code is shaken out of its boxes, and a countdown runs to “send again”.
- **[Hold to confirm](https://airflib.com/?b=hold-to-confirm)**: A button that acts only once it is held: it sinks under the finger while a ring runs round its edge, and letting go early runs it back.
- **[Image blend](https://airflib.com/?b=image-blend)**: Pictures that merge like paint when you push them together, and come apart whole.
- **[Input](https://airflib.com/?b=input)**: One labelled field for a whole form: a label that rises as you type, a password with an eye and a strength meter, a phone number shaped by its country.
- **[Likes counter](https://airflib.com/?b=likes-counter)**: A like with a count that rolls place by place: 999 carries into 1,000, and a second tap rolls it back.
- **[Liquid material](https://airflib.com/?b=liquid-material)**: A material for any element: glass, frosted or solid. Glass bends the live content behind it; panes brought close flow together like drops.
- **[Locate button](https://airflib.com/?b=locate-button)**: A “use my location” row: its arrow rocks like a balance while your app looks, swings down and turns into a pin once found.
- **[Mobile search](https://airflib.com/?b=mobile-search)**: A mobile search of one line, or of two that fold into a compact pill as the page scrolls. For search, booking and filter headers.
- **[Pixel image](https://airflib.com/?b=pixel-image)**: An interactive loader for media being generated or loaded: people can play with it while it loads, so the wait is never boring.
- **[Ripple swap](https://airflib.com/?b=ripple-swap)**: A wave that carries one view into the next. Wrap any content and start it from any trigger: the screen gathers toward the press while the work runs, then the answer bursts out as a wave, or a refusal falls back in. The button is yours; the wave tells it when to answer.
- **[Search button](https://airflib.com/?b=search-button)**: A compact round search button that grows into a field and parts from a round close button; it opens towards the start, the end or both ways.
- **[Search screen](https://airflib.com/?b=search-screen)**: Two search fields over a list: recents and suggestions first, shimmering rows while it looks, as a sheet you pull away or full screen.
- **[Stories slider](https://airflib.com/?b=stories-slider)**: A row of cards that plays like stories: the middle one runs its photos, tap its edges to step, swipe for the next card. Each card ends in its own button.
- **[Word reel](https://airflib.com/?b=word-reel)**: One big word on a drum: tap it and it spins, each tap turns it faster, then it slows down and lands on a word.

A **component** is one interaction, useful on its own. A **flow** is a whole scenario made of components, each of which you can swap through a slot.

## Install

In your project, with React 19:

```bash
npx airflib@latest add code-input
```

The installer copies the block, the components it is made of and the helpers it imports into `components/airflib/`, and adds the packages it needs with your package manager. Nothing calls back once it is installed.

Working with an AI agent? Every block's page on airflib.com has a prompt you can paste, so the agent adds the block and wires it to your data.

You can also copy a folder from `blocks/` by hand: keep `components/`, `flows/` and `lib/` side by side, so the relative imports hold.

## What is in a block

```
blocks/components/code-input/
  code-input.tsx        the component
  code-input.css        its styles, themed through --code-input-* custom properties
  code-input.types.ts   every prop, documented, with its default
  parts/                pieces with a surface of their own
  how-it-works.md       what it does, in plain words: props, motion, layout, accessibility
  code-input.test.tsx   what it promises, as tests
  index.ts
```

Shared helpers live in `blocks/lib/` and ship only with the blocks that import them.

## Develop

Node 20.19 or later and pnpm 10.

```bash
pnpm install
pnpm check    # types, tests, lint and formatting
```

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE) © 2026 Ivan Churkin
