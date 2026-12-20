# 0009. Pink theme and a top navbar

- **Status:** Accepted (2026-12-19); colors changed by [0013](0013-dark-yellow-theme.md)
- **Date:** 2026-12-19
- **Changes:** [0006](0006-green-apple-style-theme.md) (colors only; tokens and the skin stylesheet stay)

## Context

The owner wants the app's own color to be pink, and a modern bar across the top instead of the
sidebar inherited from AutoJobApplyer, so full-screen pages such as the roadmap canvas get the
whole width.

## Decision

1. The theme tokens in `globals.css` move from green to pink (hue about 355 for `--primary`,
   `--ring` and `--accent`; neutrals keep a faint pink tint). Status colors stay semantic
   (`--status-good` is still green).
2. `components/app-shell` is a sticky glass top bar: brand on the left, the menu (`top-nav.tsx`,
   pill links, icons only on phones) in the middle, user menu and theme toggle on the right.
   The sidebar is gone.
3. Pages pick their own width under the bar. The roadmap page cancels the main area's padding
   and fills the screen.

## Consequences

- Colors still come only from tokens, so a later palette change is again one file.
