# 0006. Green, Apple-style theme in tokens and one skin stylesheet

- **Status:** Accepted; colors changed to pink by [0009](0009-pink-theme-and-top-navbar.md)
- **Date:** 2026-12-16

## Context

The UI used shadcn's default greyscale theme. The product should have its own look: green, and
close to Apple's interfaces (grouped backgrounds, soft cards, capsule buttons, translucent
floating bars). `src/components/ui` is kept identical to upstream shadcn so it can be updated, so
the look cannot be written into the primitives.

## Decision

1. **Colors are tokens** in `globals.css` (`:root` and `.dark`). Light mode uses a deep green
   `--primary` with white text; dark mode a bright one with dark text. `--secondary` is the green
   tint (selected toggles, chips) and `--accent` the focused menu row.
2. **Shape and material live in `src/app/skin.css`**, which targets the primitives' `data-slot`
   attributes in a `skin` cascade layer placed after Tailwind's `utilities`. It sets only what
   call sites never override. Floating surfaces use its `glass` utility.
3. **Status colors** get one shared source in `lib/` when the first feature needs them.
4. **Fonts:** San Francisco where the system has it, Geist elsewhere (San Francisco may not be
   served as a web font).
5. Motion and translucency respect `prefers-reduced-motion` and `prefers-reduced-transparency`.

## Consequences

- Primitives can still be regenerated; a renamed `data-slot` upstream would silently lose its skin,
  so look at the pages in both themes after updating one.
- In a `skin` rule, a class at the call site cannot win. Widths and input padding stay out of it.

## Alternatives considered

- **Editing `components/ui`:** simplest to read, but every shadcn update becomes a merge.
- **Wrapper components around every primitive:** a second component layer only to add classes.
