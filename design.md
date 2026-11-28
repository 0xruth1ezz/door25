# Design: Door25

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen
- Theme: Console (dealt 2/3, seed `smart-door-access-control-753b·0c806ef7·2026-11-28·r0`, modes: light+dark)
- Axes: dark/grotesk-sans/chromatic-amber · posture: restrained

## Tokens
`assets/static/tokens.css` is the source of truth. Light mode is `:root`; dark mode applies under `[data-mode="dark"]` and `@media (prefers-color-scheme: dark)` when `:root:not([data-mode])`. All hues (`250` neutral, `80` amber, `245` cool, `150` ok, `25`/`27` bad/error) stay constant across modes.

```css
/* Light (:root) */
:root {
  color-scheme: light dark;
  --color-paper: oklch(96.5% 0.005 250);  --color-paper-2: oklch(98.5% 0.005 250);  --color-paper-3: oklch(93.2% 0.007 250);
  --color-ink: oklch(18% 0.01 250);  --color-ink-2: oklch(30% 0.01 250);  --color-muted: oklch(46% 0.012 250);
  --color-rule: oklch(84% 0.01 250);  --color-rule-2: oklch(70% 0.012 250);
  --color-accent: oklch(51% 0.145 80);  --color-accent-ink: oklch(98.5% 0.006 80);  --color-accent-soft: oklch(94.5% 0.028 80);  --color-focus: oklch(51% 0.145 80);
  --color-cool: oklch(46% 0.14 245);  --color-cool-soft: oklch(93.5% 0.028 245);
  --body-weight: 400;
}

/* Dark ([data-mode="dark"] and prefers-color-scheme: dark when auto) */
[data-mode="dark"] {
  color-scheme: dark;
  --color-paper: oklch(17% 0.008 250);  --color-paper-2: oklch(21% 0.009 250);  --color-paper-3: oklch(13.5% 0.007 250);
  --color-ink: oklch(95% 0.005 250);  --color-ink-2: oklch(83% 0.008 250);  --color-muted: oklch(71% 0.01 250);
  --color-rule: oklch(31% 0.01 250);  --color-rule-2: oklch(42% 0.012 250);
  --color-accent: oklch(82% 0.15 80);  --color-accent-ink: oklch(18% 0.04 75);  --color-accent-soft: oklch(29% 0.05 80);  --color-focus: oklch(82% 0.15 80);
  --color-cool: oklch(77% 0.12 245);  --color-cool-soft: oklch(29% 0.05 245);
  --body-weight: 350;
}
```
The spacing scale, the app type scale (1.2 ratio), the easings, the durations and the self-hosted Latin `@font-face` rules live in `assets/static/tokens.css`.

## Controls
- Primary: `--color-accent` fill with `--color-accent-ink` · `6px` radius · `40px` height (`48px` on coarse pointers)
- Secondary / row action: `1px solid var(--color-rule-2)` on `--color-paper-2` · same radius and height; row actions highlight in `--color-accent-soft` / `--color-accent` on hover
- Mode switcher: segmented `Auto / Light / Dark` control in the top bar persisted via `localStorage` (`door25-mode`) and restored before first paint
- Inputs: `--color-paper-3` ground, `1px solid var(--color-muted)` edge, inset `2px` `--color-focus` outline, `40px` height

## Motion
- Character: severe; state transitions only (`--dur-micro` 120ms, `--dur-short` 220ms, `--ease-out`), no load reveals or hover lift; under `prefers-reduced-motion: reduce` everything ends at once.

## Exports
`assets/static/tokens.css`, `assets/static/base.css`, `assets/static/door25.css`, and `assets/static/theme.js` in this project. Fonts are self-hosted under `assets/static/fonts/` for zero external requests.
