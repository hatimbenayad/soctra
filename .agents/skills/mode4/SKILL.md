---
name: mode4
description: Create a Soctra Mode 4 (Apple Keynote / Product-Reveal — apple) vertical 1080x1920 video or tight 20-30s launch video with obsidian dark contrast, physics springs, 3D mockups, and human approval.
---

# Soctra Mode 4 — Apple Keynote & Product Launch (`apple`)

Use this skill when the user invokes `/mode4` or asks for an **Apple Keynote**, **product-reveal**, or **project launch** vertical video (`theme_mode="apple"`).

## Launch-Video Pacing Rules (20–30 s Product Reveal)
- **Hook (0–3 s)**: Open with a single bold thesis or problem stat (`apple_hero` or `apple_stat`) — max 10 words, zero filler intro.
- **Proof (3–15 s)**: Show the real product, interface, CLI, or benchmark (`apple_mockup` with 3D tilt, `apple_callout` with animated SVG leader lines, `apple_compare` for before/after).
- **Payoff & CTA (15–30 s)**: Land one crisp takeaway and clean outro (`apple_outro`) with repo/URL.
- **Visual restraint**: Obsidian Dark canvas (`invert=True` only for deliberate Alabaster Light contrast beats), single soft studio radial glow (`blue`, `purple`, `amber`, or `silver`), calm motion profile, soft `"apple"` SFX profile.

## Production Workflow
1. Ground every benchmark, feature, or claim in real repo files or `ResearchFact` items (never invent metrics).
2. Present the scene plan / Loop Map to the user for approval before voice synthesis or rendering.
3. Build via `soctra.pipeline.build_video_from_script(..., theme_mode="apple", apple_accent="blue")` (or JSON plan via `soctra render-plan <plan.json> [--fps 30|60]`, optionally with `source_video` for talking-head compositing).
4. Inspect check frames and present the finished video + caption to the user. **Never post without explicit human approval.**
