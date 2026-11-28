# Design: Door25

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen
- Theme: Console (dealt 2/3, seed `smart-door-access-control-753b·0c806ef7·2026-11-28·r0`, colourway: graphite)
- Axes: dark/grotesk-sans/chromatic-amber · posture: restrained

## Tokens
`assets/static/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(17% 0.008 250);  --color-paper-2: oklch(21% 0.009 250);  --color-paper-3: oklch(13.5% 0.007 250);
  --color-ink: oklch(95% 0.005 250);  --color-ink-2: oklch(83% 0.008 250);  --color-muted: oklch(71% 0.01 250);
  --color-rule: oklch(31% 0.01 250);  --color-rule-2: oklch(42% 0.012 250);
  --color-accent: oklch(82% 0.15 80);  --color-accent-ink: oklch(18% 0.04 75);  --color-focus: oklch(82% 0.15 80);
  --color-cool: oklch(77% 0.12 245);  --color-cool-soft: oklch(29% 0.05 245);
  --font-display: "Host Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-body: var(--font-display);
  --font-outlier: "Atkinson Hyperlegible Mono", ui-monospace, monospace;
  --radius-card: 10px;  --radius-pill: 6px;  --rule-hair: 1px;  --shadow-card: none;
}
```
The spacing scale, the app type scale (1.2 ratio), the easings, the durations and the self-hosted Latin `@font-face` rules live in `assets/static/tokens.css`.

## Controls
- Primary: `--color-accent` fill with `--color-accent-ink` · `6px` radius · `40px` height (`48px` on coarse pointers)
- Secondary: `1px solid var(--color-rule-2)` on `--color-paper-2` · same radius and height
- Inputs: `--color-paper-3` ground, `1px solid var(--color-muted)` edge, inset `2px` `--color-focus` outline, `40px` height

## Motion
- Character: severe; state transitions only (`--dur-micro` 120ms, `--dur-short` 220ms, `--ease-out`), no load reveals or hover lift; under `prefers-reduced-motion: reduce` everything ends at once.

## Exports
`assets/static/tokens.css` and `assets/static/base.css` in this project. Fonts are self-hosted under `assets/static/fonts/` for zero external requests.
