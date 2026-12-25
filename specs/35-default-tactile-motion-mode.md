# Spec 35: Default Minimalist Tactile Motion Mode (`theme_mode="default"`)

## Objective
Add a new **`default`** vertical (`1080×1920`) Remotion visual mode inspired by modern tactile product-motion explainers, tailored to Soctra's minimalist **white, black, and deep dark-blue** identity (zero neon colors, restrained non-exaggerated springs). Make `default` the default `theme_mode` for new renders while preserving 100% backward compatibility for Modes 1–6 (`paper`, `swiss`, `ember`, `style2`, `apple`, `mode5`/`desk`, `mode6`/`visual`, and Mode 3 Blender 3D).

## Art Direction & Palette (`video/src/styles/default/theme.ts`)
- **Primary Light Canvas:** Crisp editorial off-white (`#FAFAF9`) with fine square graph-paper grid (`54px`, `rgba(15, 23, 42, 0.055)`) and ultra-subtle ambient cool slate depth.
- **High-Contrast Dark Flip (`invert: true`):** Deep charcoal-navy (`#0E1525`) with subtle white square grid (`rgba(255, 255, 255, 0.06)`) used selectively on 1–2 pacing beats per video.
- **Accents (Zero Neon):**
  - Primary Ink: `#111318` (black) / `#F8FAFC` (on dark flip)
  - Editorial Dark Blue Accent: `#1E3A8A` (deep navy) & `#1D4ED8` (crisp cobalt-navy for active pills/buttons) / `#93C5FD` (soft steel-blue italic accent on dark flip)
  - Elevated Cards: `#FFFFFF` with soft diffused studio shadow `0 18px 44px rgba(15, 23, 42, 0.09)` and crisp `1.5px solid rgba(15, 23, 42, 0.08)` border
  - Confirmation State: `#15803D` (muted emerald, used only for `✓ Copied` / confirmed badges)
- **Typography:** `Inter` (bold geometric sans, line 1), `Instrument Serif` (expressive italic serif, line 2), `JetBrains Mono` (commands, URLs, badges).
- **Safe Zones (iPhone 14 Pro / Oppo A78 verified):**
  - Top segmented progress bar at `y = 186px`
  - Two-line blur-to-sharp header at `y = 228px` (below TikTok/Reels top search bar)
  - Interactive stage: `y = 430px .. 1440px`
  - Bottom safe-zone keyword captions: `bottom = 330px` (above TikTok description/buttons)

## Optional Corner Avatar Sticker (`presenterImage`)
- Off by default — renders cleanly without any face/character when omitted.
- When `presenterImage` is supplied (user's own PNG cutout figure), renders in the bottom-left corner with a crisp white sticker border, soft drop shadow, and subtle restrained idle sway.

## Ten Reusable Interactive Scene Templates (`video/src/styles/default/scenes.tsx`)
1. `default_phone_scroll` — Scrolling minimal phone feed + orbiting icon badges + focus badge.
2. `default_window_click` — Minimal macOS window + segmented tab toggle + animated cursor click & dark-blue link pill.
3. `default_cartridge` — Tactile module cartridge dropping into dark obsidian reader dock + live progress bar.
4. `default_command_palette` — Chat/command window with cursor ripple, `/command` live typing, and autocomplete card.
5. `default_url_extract` — Command pill + mini browser preview + 2 side-by-side insight cards.
6. `default_grid_scan` — 2×2 dashed slots → 4 dark cards → sweeping dark-blue magnifying glass → white reveal cards.
7. `default_profile_stack` — Subject header + 3 stacked elevated callout cards with square icon badges.
8. `default_message_compose` — 3 stacked message cards with animated pencil typing + optional badge stamp + highlighted tone match.
9. `default_copy_send` — Message card with `Copy` → `✓ Copied` cursor click → chat bubble send animation.
10. `default_cta_tiles` — Follow/Repo pill + bouncing black tactile keycap letter tiles + dark-navy/black CTA card.

Standard generic scene types (`kinetic_text`, `big_number`, `diagram`, `code`, `terminal`, `list`, `quote`, `stat`, `panel`, `popup`) automatically map onto these minimalist tactile components when `theme_mode="default"` is selected.

## Audio & SFX (`soctra/sfx.py`)
- Add `profile="tactile"` mapping scene changes and UI interactions to soft local Wyzowl CC0 clicks, pops, keyboard taps, and subtle whooshes mixed below Kokoro-82M voiceover.

## Verification
- TypeScript typecheck (`npx tsc --noEmit`) in `video/`.
- Unit tests in `tests/test_default_mode.py` + full `pytest -v`.
- End-to-end 20–25s rendered `.mp4` test video in `theme_mode="default"` with 0.5 s motion QA check frames visually inspected.
