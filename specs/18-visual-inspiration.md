# Spec 18: `inspiration` — Browser Visual Research & Style Previews (Part C)

## Branch
`feat/motion-sound` → `develop`

## Purpose
Collect ~20 real vertical motion-design references locally (kept strictly out of git) using a dedicated Chrome profile at human pace, distill concrete design rules in our own words into `references/STYLE_NOTES.md`, and render **one real Remotion still frame per candidate style direction** (3 real PNGs with actual colors & fonts) so the user can pick visually.

## Inputs
- Search queries on Pinterest (and Dribbble / Behance if useful):
  - `motion graphics explainer vertical`
  - `kinetic typography`
  - `dark UI motion design`
  - `tiktok explainer animation`
  - `app promo motion design`
- Dedicated Chrome profile only (stop immediately on login wall, captcha, or warning).

## Outputs
- `references/` (images kept **out of git completely** via `.gitignore` for `references/images/`):
  - ~20 screenshots/images saved locally in `references/images/` (small volume, personal study only).
  - `references/SOURCES.md` mapping each file to its source URL.
- `references/STYLE_NOTES.md` (written completely in our own words — never copying text or reusing third-party images/footage):
  - Concrete, measurable rules observed across references (type scale, elements per scene, entrance motion, hold duration, camera drift, contrast).
  - 3 distinct style directions, each paired with a **real rendered Remotion still frame** (`references/previews/direction_1.png`, `direction_2.png`, `direction_3.png`) using real fonts and palettes so the user picks by looking at actual frames, not text descriptions.

## Error Cases
- Login wall, captcha, or warning -> stop immediately, report honestly, never work around it.
- Reference images tracked by git -> blocked by `.gitignore` (`references/images/` and `references/previews/`).

## How It Will Be Tested
- Verify `references/images/` is ignored by `git status`.
- Verify `references/SOURCES.md` lists source URLs for every saved screenshot.
- Verify `references/STYLE_NOTES.md` is paired with 3 valid `1080×1920` Remotion PNG previews for user selection before updating `video/src/theme.ts`.
