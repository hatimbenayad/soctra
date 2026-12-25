---
name: default-mode
description: Create a Soctra Default Mode (Minimalist Tactile Motion — crisp white, black & deep dark-blue square-grid UI animations) vertical 1080x1920 video with Kokoro voiceover, synced CC0 SFX, optional corner avatar sticker, and human approval.
---

# Soctra Default Mode — Minimalist Tactile Motion (`theme_mode="default"`)

Use this skill when the user asks for a **Default Mode** video (or does not specify another mode).

## Art Direction Rules
- **Minimalist White, Black & Deep Dark-Blue Palette (Zero Neon):**
  - Primary canvas: crisp off-white square graph-paper grid (`#FAFAF9`) with soft monochrome/navy studio depth.
  - Selective pacing flip (`invert=True` on 1–2 scenes per video): deep charcoal-navy (`#0E1525`) with subtle white grid lines to reset viewer attention.
  - Accent color: deep editorial dark blue (`#1E3A8A`) + crisp charcoal black (`#111318`). Never use neon or exaggerated cartoon colors.
- **Two-Line Blur-to-Sharp Header:**
  - `title` renders as bold `Inter` (line 1).
  - `sublabel` renders as italic `Instrument Serif` in dark blue (line 2).
- **Optional Corner Avatar Sticker (`presenter_image`):**
  - **Off by default** — if the user does not supply a personal avatar image, omit `presenter_image` so the corner stays clean.
  - Tell users they can optionally pass `presenter_image=Path("path/to/my_avatar.png")` to `build_video_from_script()` to display their own corner explainer figure with a crisp white sticker ring and subtle idle sway.

## Ten Tactile Interactive Scene Templates (`video/src/styles/default/`)
Never repeat the exact same template back-to-back:
1. `default_phone_scroll` — Scrolling minimal phone feed (`steps`) + orbiting monochrome/navy icon badges (`step_icons`, `icon`).
2. `default_window_click` — macOS window + segmented tab toggle (`before[0]` vs `after[0]`) + animated cursor click & dark-blue link pill (`command`, `body[0]`).
3. `default_cartridge` — Tactile dark-blue module cartridge (`body[0]`, `badge`, optional `prefix` chip) dropping into an obsidian dock with live progress bar.
4. `default_command_palette` — Clean chat window typing `/command` (`command`, `body[0]`, `badge`) with autocomplete card.
5. `default_url_extract` — Top command pill (`command`) + mini browser preview (`body[0]`, optional `image_path`) + 2 side-by-side insight cards (`before=[label, val]`, `after=[label, val]`).
6. `default_grid_scan` — 2×2 dashed slots filling with dark cards (`steps`, `step_icons`) + sweeping dark-blue magnifying glass revealing white insight cards (`body`).
7. `default_profile_stack` — Subject header (`badge`, `quote_author`, `icon`) + 3 stacked elevated callout cards (`callouts` or `body`).
8. `default_message_compose` — *(Great with `invert=True` dark-navy flip!)* 3 stacked cards with animated pencil live-typing (`body`) + optional stamp badge (`badge`).
9. `default_copy_send` — Message card (`body[0]`) with animated `Copy` → emerald `✓ Copied` button flip + chat bubble send (`badge`).
10. `default_cta_tiles` — Repo/handle pill (`quote_author`) + bouncing black keycap letter tiles (`badge`, max 8 chars) + dark-navy CTA card (`body[0]`, `command`).

## Production Workflow
1. Ground every factual beat in `ResearchFact` items (`soctra.loops.validate_loops`).
2. Author 5–8 concise scenes mixing templates above, using `invert=True` on 1–2 turning-point beats.
3. Render via `build_video_from_script(..., theme_mode="default", verify_motion=True)` (pass `presenter_image=...` only if the user supplied one).
4. Inspect extracted 0.5 s check frames for safe-zone clearance, typography sharpness, and motion quality, then present the final `.mp4` and caption for human approval before publishing.
