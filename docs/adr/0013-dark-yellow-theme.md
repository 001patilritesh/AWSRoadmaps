# 0013. Dark yellow theme

- **Status:** Accepted
- **Date:** 2026-12-20
- **Changes:** [0009](0009-pink-theme-and-top-navbar.md) (colors only; the top navbar stays)

## Context

The owner wants the app's own color to be dark yellow instead of pink.

## Decision

1. The theme tokens in `globals.css` move from pink to dark yellow: hue about 82–85 for
   `--primary`, `--ring` and `--accent` (`oklch(0.68 0.14 82)` light, `oklch(0.78 0.15 85)` dark).
   Neutrals keep a faint warm-yellow tint, and the charts and wallpaper run from amber to yellow.
2. Text on `--primary` is dark in both modes (white on yellow is hard to read).
3. Status colors stay semantic, and each roadmap still wears its certification's colors
   ([ADR 0010](0010-certification-badge-and-theme.md)), except the overall progress bar, which is
   dark yellow and sits in a strip above the canvas instead of over it.
4. The app icon (`src/app/icon.svg`) uses the same yellow on a dark brown tile.

## Consequences

- Colors still come only from tokens, so a later palette change is again one file plus the icon.
