---
name: mode2
description: Create a Soctra Mode 2 (Swiss Minimalist Editorial — style2) vertical 1080x1920 video with mixed-weight typography, coral starbursts, floating mockups, Kokoro voiceover, and human approval.
---

# Soctra Mode 2 — Swiss Minimalist Editorial (`style2`)

Use this skill when the user invokes `/mode2` or asks for a **Mode 2** / **Style 2** (`theme_mode="style2"`) Swiss minimalist vertical video.

## Visual & Design Discipline
- **Palette & type**: Warm off-white `#FAF8F5`, pitch-black `#0D0D0D`, coral `#FF5A36`, subtle architectural grid, `Space Grotesk` + `Inter` + `IBM Plex Mono`.
- **Mixed-weight headlines**: Highlight 1–2 load-bearing words per headline with `**bold**` spans so the eye snaps immediately to the thesis.
- **Art-directed layouts**: Vary compositions across `centered`, `asymmetric`, `mockup` (browser/smartphone mockups & floating screenshots), `oversized_stat`, `concept_diagram`, and `comparison`. Avoid repeating the same layout on adjacent scenes.

## Production Workflow
1. Ground every claim in sourced `ResearchFact` items (`soctra.loops.validate_loops`) and get user approval on the Loop Map (`format_loop_map`).
2. Render with `soctra.pipeline.build_video_from_script(..., theme_mode="style2", verify_motion=True)`.
3. Inspect the 0.5 s check frames for clipping, contrast, and motion.
4. Show the rendered MP4 and caption to the user. **Never post without explicit human approval.**
