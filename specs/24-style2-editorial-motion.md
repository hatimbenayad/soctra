# Spec 24: Style 2 — Premium Editorial Motion-Design Video Style

## Purpose
Add **Style 2** (`theme_mode="style2"`) as an independent, minimalist Swiss/editorial motion-design visual system alongside **Style 1** (`paper`, `swiss`, `ember` — preserved completely untouched).

## Overall Art Direction (`style2`)
- **Palette**:
  - Background: clean warm off-white (`#FAF8F5`) / crisp paper sheet (`#FFFFFF`)
  - Primary typography: rich black (`#0D0D0D`)
  - Secondary text: muted grey (`#6E6A64`)
  - Accent graphics: coral/orange (`#FF5A36`)
  - Hairlines & subtle grid: `#E5E0D8`
- **Typography**:
  - `Space Grotesk` (display/headlines, weights `300`, `500`, `700`) + `Inter` (body/mixed weights `300`, `400`, `600`, `700`, `800`) + `IBM Plex Mono` (micro category labels) via `@remotion/google-fonts`.
  - Supports **mixed font weights within a single sentence** (`**bold**` spans render heavy `800`, unmarked spans render editorial light/regular `300`–`500`) and controlled line breaks.
- **Avoid**: rounded-card clutter, corporate PowerPoint layouts, excessive gradients, neon colors, bounce/spin overload.

## Modular React Architecture (`video/src/styles/style2/`)
Cleanly separated modules per architecture requirements:
1. `theme.ts` — Palette, Google Fonts (`Space Grotesk`, `Inter`, `IBM Plex Mono`), type scale, safe box (`x: 64..932`, `y: 140..1310`).
2. `animations.ts` — Deterministic `useCurrentFrame()` / `spring()` / `interpolate()` presets (`smoothReveal`, `maskRise`, `gentleFloat`, `scaleSettle`, high damping `{ damping: 200 }` without bouncy overshoot).
3. `transitions.tsx` — `EditorialTransition` wrapper (smooth positional + opacity crossfade/mask between scenes).
4. `graphics.tsx` — `SubtleEditorialGrid`, `CoralStarburst`, `ThinRule`, `GeometricFlow`.
5. `typography.tsx` — `EditorialLabel`, `MixedWeightHeadline`, `KineticPhraseReveal`.
6. `media.tsx` — `BrowserMockup`, `SmartphoneMockup`, `FloatingScreenshot` (realistic proportions, ambient shadow, optional `staticFile` image or clean product UI representation, subtle float).
7. `scenes.tsx` — 6 distinct art-directed compositions selected by content (`centered_statement`, `asymmetric`, `mockup_showcase`, `oversized_stat`, `concept_diagram`, `comparison`).
8. `Style2Video.tsx` — Top-level Style 2 composition wiring `WordCaptions` styled for `style2`.

## Python Integration (`soctra/video.py` & `soctra/pipeline.py`)
- Accept `"style2"` in `theme_mode` validation alongside `"paper"`, `"swiss"`, `"ember"`, `"dark"`, `"light"` (keeping `"paper"` as `Style 1` default so Style 1 behavior is 100% preserved).
- Extend `SceneSpec` / `ScriptScene` with optional Style 2 metadata (`layout`, `screenshot`, `mockup`, `compare_left`, `compare_right`, `sublabel`), staging any local `screenshot` image into `video/public/` cleanly if provided.

## Verification
- `npx tsc --noEmit` clean in `video/`.
- `python -m pytest -q` passes with unit tests for `style2` `theme_mode` and scene validation.
- Render and visually inspect multi-scene **Style 2** preview stills and a rendered `15–20s` vertical `1080×1920` test video in `output/style2_preview/` covering diverse compositions (statement, mockup, oversized stat, comparison, diagram).
