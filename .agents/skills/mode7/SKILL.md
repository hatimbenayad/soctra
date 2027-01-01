---
name: mode7
description: Create a Soctra Mode 7 (Creator — Hybrid Waist-Up Animated Presenter + Light-Graph-Paper / Dark-IDE Code Walkthrough) vertical 1080x1920 developer explainer Reel with Kokoro voiceover, synced CC0 SFX, and human approval.
---

# Soctra Mode 7 — Creator (`theme_mode="mode7"` / `"creator"`)

Use this skill when the user invokes `/mode7` or asks for a **developer explainer / creator Reel** with a waist-up animated presenter, meme-hook cards, part badges, and live code walkthroughs.

## Hybrid Presenter Avatar (Option 2)
Mode 7 composites two optional sprite-sheet families prepared by `soctra.avatar.prepare_avatar_pack` with `sticker_border_px=0, keep_all_components=True` (detached hands and props are preserved):
- **Head / viseme sheet** (`[avatar] image`, default 5x4 = 20 lip-sync cells) — driven by Kokoro word timings via phoneme mapping, placed seamlessly over the neck collar with subtle head tilt, talking bounce, and blink micro-pulse.
- **Headless torso / arm poses** (`[avatar] bodies_image`, default 2x2): `0=neutral`, `1=pointing_both`, `2=shrug`, `3=crossed_arms`.
- **Full waist-up emotion poses** (`[avatar] emotions_image`, default 3x2): `0=thinking`, `1=facepalm`, `2=shocked`, `3=sad`, `4=pointing_one`, `5=smirk`. Crisp pop-in spring on pose change.
- Set `avatar_pose` per `ScriptScene` (or `"hidden"` to hide the presenter). `avatar_scale` adjusts scale (0.5–1.6). If only head images exist, a head-only fallback renders centered.

## Scene Templates (`video/src/styles/mode7/`, 7 types)
Never repeat the same template back to back. All visuals stay in the top band (`y 130..920`); borderless captions sit at `y 960..1090`; presenter is centered at `y 1090..1640`.
- `creator_meme_hook` — Hook opener: shadowed reaction media card (`media_path` for `.mp4`/`.webm`/`.gif`/image or `image_path`), optional `stamp_text` (e.g. `"REJECTED"`), progressive grey→black italic serif hook lines. **Must be scene 1** (also accepts `creator_title_bumper`, `creator_ui_zoom`, `creator_code_walkthrough`).
- `creator_title_bumper` — Giant mixed editorial serif title + hollow italic `sublabel`, 2.5D blurred puzzle parallax, floating `image_path` prop, `part_badge` brush banner.
- `creator_ui_zoom` — Dark docs/feature card list (`steps` + `body`) or screenshot (`image_path`) with 3D tilt and focus zoom.
- `creator_code_walkthrough` — Dark IDE `CodeBlock` with `code`, `badge`, `highlight_lines` (1-based), `insert_lines` (`{"afterLine": int, "text": str, "delaySec"?: float}`), and `code_annotations` (`{"kind": "arrow"|"box"|"oval", "line": int, "endLine"?: int, "label"?: str, "side"?: ..., "delaySec"?: float}`).
- `creator_file_tree` — Dark IDE Explorer file tree (`title` folder + `steps` files + `sublabel` overflow count), or problem checklist (`body` with crimson ❌ / emerald ✓ + optional top reaction `media_path`).
- `creator_split_reaction` — Top reaction `media_path` + blurred scrolling `CodeBlock` + delayed pop-over (`screenshot` or `badge`).
- `creator_outro_cta` — White graph-paper italic serif CTA + blue `part_badge` / `badge`, optional `sublabel` and `body` chips.

## Visual & Audio Language
- Hybrid stage: vignetted white graph paper (`#F7F7F5`, square grid, fine `grain.png`) for hook/title/outro; dark `#1D1F21` IDE for UI/code/tree/split scenes.
- Hand-drawn white sketch markup via `@remotion/paths` (`evolvePath`), blue painterly `PART 1`/`PART 2` brush banners, crimson rubber stamp slams, horizontal motion-blur swipes.
- Borderless captions (no pill/card) with strong shadow/halo; hidden automatically on `creator_meme_hook`, `creator_title_bumper`, and `creator_outro_cta`.
- SFX profile `creator` maps `stamp_impact` to firm impacts and `sketch_draw` to marker/pen drawing cues.

## Production Workflow
1. Ground the script in verified `ResearchFact` items and plan a curiosity loop (`soctra.loops.validate_loops`).
2. Author `ScriptScene` objects with varied `creator_*` types, explicit `avatar_pose`, `highlight_lines`, `insert_lines`, and `code_annotations` for code scenes.
3. Render with `soctra.pipeline.build_video_from_script(..., theme_mode="mode7", verify_motion=True)` — avatar sheets and local `media_path` assets are staged and cleaned up automatically; motion QA uses a 0.25 mean-abs-diff threshold.
4. Inspect extracted 0.5s check frames for safe-band clearance, caption readability, and presenter alignment, then show the finished video and caption to the user. **Never post without explicit human approval.**

## Using the User's Own Voice Recording (No Kokoro TTS)
When the user supplies their own audio file + subject instead of asking for AI speech synthesis:
1. Analyze their recording first with `soctra voice-analyze path/to/voice.mp3 --language auto` (or `ar-MA` / `en` / `es`) or `voice_result_from_recording(...)` to get exact word & segment timestamps.
2. Storyboard matching `ScriptScene`s (or explicit `SceneSpec`s) with `creator_*` templates and `avatar_pose` choices aligned to what they said.
3. Call `soctra.pipeline.build_video_from_recording(..., voice_result=voice, theme_mode="mode7", verify_motion=True)` — the presenter head still lip-syncs to the user's real spoken words, CC0 SFX still mix cleanly underneath, and Kokoro TTS is **never** called.

