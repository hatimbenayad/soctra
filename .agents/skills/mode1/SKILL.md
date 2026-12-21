---
name: mode1
description: Create a Soctra Mode 1 (Cardless Editorial Motion — paper, swiss, or ember) vertical 1080x1920 video with bold typography, grounded open/close loops, Kokoro voiceover, and human approval.
---

# Soctra Mode 1 — Cardless Editorial Motion

Use this skill when the user invokes `/mode1` or asks for a **Mode 1** (`paper` default, `swiss`, or `ember`) vertical explainer video.

## Visual & Design Discipline
- **Theme palettes**: `theme_mode="paper"` (default warm paper `#F2EDE4` + vermilion `#E8452C`), `"swiss"`, or `"ember"`.
- **Cardless, high-contrast editorial layout**: Anchor text left-aligned in the top third of the safe box (`x: 64..932`, `y: 140..1310`). Never fall back to generic centered dark boxes or cluttered multi-glow cards (max 1 glow per frame).
- **Typography-first hierarchy**: Use the `220/150/96/60/38` scale, intentional negative space, and varied scene types (`kinetic_text`, `big_number`, `diagram`, `code`, `terminal`, `split`, `table`, `list`, `quote`, `chart`). Never place two identical scene types back to back.
- **Opt-in visuals**: Icons and MIT illustrations (`assets/library/`) are strictly opt-in; use them only when they directly clarify a beat.

## Production Workflow
1. Ground every factual claim in `ResearchFact` items (`fact_id`) and validate structure with `soctra.loops.validate_loops` (5–8 beats, max 10-word opening hook, max 2-beat loop delay).
2. Present the Loop Map (`format_loop_map`) to the user for approval before synthesizing voice or rendering.
3. Build via `soctra.pipeline.build_video_from_script(..., theme_mode="paper")` (or `"swiss"` / `"ember"`), keeping `verify_motion=True`.
4. Inspect extracted check frames for overflow or static frames, then show the finished video and caption to the user. **Never post without explicit human approval.**
