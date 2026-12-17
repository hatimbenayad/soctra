# Spec 19: `editorial-ui` — Cardless Editorial Motion System & 3 Pro Themes

## Branch
`feat/editorial-ui` → `develop`

## Purpose
Replace generic centered dark-mode cards with an editorial, high-contrast vertical (`1080×1920`) motion system: no default card borders/boxes, strict `220/150/96/60/38` type scale, left-aligned top-third anchoring inside the TikTok safe box (`x: 64..932`, `y: 140..1310`), 1 glowing element max per frame, and 3 complete theme systems (`SWISS`, `PAPER`, `EMBER`) with real `@remotion/google-fonts`.

## Inputs
- `themeMode: "swiss" | "paper" | "ember"` (with `"dark"`/`"light"` aliases mapped cleanly to `"swiss"`/`"paper"` so existing Python callers stay compatible)
- `invert?: boolean` on `SceneSpec` (for `SWISS` light/dark flip pacing beat)
- `ghost?: string` on `SceneSpec` (background parallax ghost word/number)

## Outputs
- `video/public/grain.png` — 256×256 tileable noise texture (no slow SVG `feTurbulence`).
- `video/src/theme.ts`:
  - `Palette` type and `SWISS`, `PAPER`, `EMBER` palettes with `@remotion/google-fonts` (`Archivo` + `IBM Plex Mono`, `Bricolage Grotesque` + `JetBrains Mono`, `Sora` + `Fira Code`).
- `video/src/components/BackgroundStage.tsx`:
  - 4-layer background: base color, drifting spotlight + secondary spot, parallax ghost word (`5%` opacity), tiled `grain.png`, and radial vignette.
- `video/src/components/KineticTextScene.tsx`:
  - `MaskLine` (clip-mask rise) + `Highlight` (sweeping bar) + `38px` mono label + `150px` headline + self-drawing icon + `60px` support line, zero outer card.
- `video/src/components/BigNumberScene.tsx`:
  - `@remotion/layout-utils` `fitText` sized from final target value (tabular-nums, up to `380px`), unit in accent, thin fill line, `38px` label, `60px` support line.
- `video/src/components/DiagramCard.tsx`:
  - Top-to-bottom flow using `@remotion/paths` (`evolvePath`, `getPointAtLength`), pill/circle nodes with icons (no big boxes), traveling dot, auto-shift to keep active node centered, inactive nodes dimmed to `40%`.
- Remaining scene types (`terminal`, `code`, `split`, `table`, `list`, `icon_grid`, `chart`, `quote`) upgraded to match after user selects the winning theme from the 3×3 still previews.

## How It Will Be Tested
- `npx tsc --noEmit` in `video/` and `python -m pytest -q`.
- Render the same 3 scenes (`kinetic_text` hook, `big_number`, `diagram`) in all 3 themes (`SWISS`, `PAPER`, `EMBER` = 9 stills) and present them to the user for visual comparison before choosing a default theme and finishing the remaining scene types.
