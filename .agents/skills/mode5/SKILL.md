---
name: mode5
description: Create a Soctra Mode 5 (Editorial Desk / Graph-Paper & Red-Ink Markup — mode5/desk) vertical 1080x1920 video with subject-driven dynamic props, Kokoro voiceover, tactile pen SFX, and human approval.
---

# Soctra Mode 5 — Editorial Desk (`mode5` / `desk`)

Use this skill when the user invokes `/mode5` or asks for a **Mode 5** / **Editorial Desk** / **graph-paper whiteboard** vertical video (`theme_mode="mode5"`).

## Subject-Driven Directing Guide
NEVER reuse hardcoded motifs from past demos (no default AI orbs, no fake offline toasts, no fake `Ctrl+V` / `Installed` bars when unrelated). Compose every scene dynamically to fit the topic:
- **Templates**: Pick only the `desk_*` templates that serve the story: `desk_strike_swap`, `desk_repo_card`, `desk_monitor`, `desk_torn_paper`, `desk_terminal_install`, `desk_key_card`, `desk_fallback_diagram`, `desk_social_cta`. Never repeat the same template back to back.
- **`visual_kind` & icons**: Set `visual_kind` (`"icon"`, `"screenshot"`, `"badge_grid"`, `"none"`, or `"orb"` ONLY for voice/orb topics) and `icon` / `desk_meta.icon` (`shield`, `database`, `code`, `dollar`, `chart`, `lock`, `rocket`, `cpu`, `mail`, `calendar`, etc.).
- **`desk_monitor`**: Match `screen_kind` to the topic: `"code"` (syntax-highlighted editor + `desk_meta.callout`), `"chart"` (animated `bars`), `"inbox"` (red-circled row), `"calendar"`, `"screenshot"`, or `"app"`.
- **`desk_fallback_diagram`**: Populate `desk_meta.diagram` (`top_label`, `top_status`, `left_node`, `left_icon`, `right_node`, `right_icon`, and optional `toast_title`/`toast_sub`) specifically for the topic's architecture or comparison.
- **`desk_terminal_install`**: Set `desk_meta.show_progress` / `progress_label` / `show_keycaps` only when relevant.
- **Red-ink markup**: Choose `ink_markup` per scene (`"auto"`, `"strike"`, `"circle"`, `"underline"`, `"double_underline"`, `"cross_x"`, `"arrow"`, `"none"`).

## Production Workflow
1. Ground every fact in `ResearchFact` items (`soctra.loops.validate_loops`) and get explicit user approval on the Loop Map (`format_loop_map`).
2. Render with `soctra.pipeline.build_video_from_script(..., theme_mode="mode5", verify_motion=True)` (uses `1.07×` Kokoro cadence and tactile `"desk"` pen/marker/keyboard SFX automatically; pass `presenter_image` only if requested).
3. Inspect check frames for readability and top-caption overlap, then show the finished video and caption to the user. **Never post without explicit human approval.**
