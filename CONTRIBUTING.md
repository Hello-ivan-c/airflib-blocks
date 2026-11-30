# Contributing

Thank you for taking the time. A bug report with the steps that show it, the browser and the device is the most useful thing you can send. For a change, open an issue first, so we can agree on it before you spend time on code.

## What a block must be

Blocks are pasted into other people's products, so the code is held to the same bar as the motion:

- **Touch first.** Every interaction works by finger, mouse and keyboard, through Pointer Events.
- **Light and dark.** Both look deliberate; colours come from the block's own custom properties.
- **Accessible.** Real elements and labels, focus you can see, and reduced motion respected: nothing moves, nothing is lost.
- **Readable.** Full words for names, a named constant with its unit for every number that means something, a why-comment where the reason is not obvious. A junior should follow a section top to bottom and see why each part is there.
- **Honest props.** Every prop is documented in the types file with its default. A block works with no props at all, on sample data.
- **Tested.** What a block promises is a test: its states, its edge cases, and no accessibility violations.
- **Described.** `how-it-works.md` says what the block does in plain words, and stays true to the code.

## Checks

```bash
pnpm install
pnpm check
```

A pull request needs `pnpm check` green. Motion is checked by hand in Safari (macOS and iOS), Chrome and Firefox; say in the pull request where you tried it.

## How changes land

The blocks are developed together with the site at airflib.com, where each one runs live. An accepted pull request is carried over there and comes back here with the next release, credited to you.
