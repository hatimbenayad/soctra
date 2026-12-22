---
name: mode6
description: Create a Soctra Mode 6 (Nano Banana Visual Storyteller — high-res topic images + transparent cutouts) vertical 1080x1920 video with Kokoro voiceover, SFX, and human approval.
---

# Soctra Mode 6 — Nano Banana Visual Storyteller (`mode6` / `visual` / `nanobanana`)

Use this skill when the user invokes `/mode6` or asks for a **Mode 6** video driven by custom AI-generated images (**Nano Banana** via the `image-generator` subagent), including zero-background transparent cutouts.

## Image Generation & Background Rules
- Invoke the **`image-generator`** subagent (powered by Nano Banana) to generate crisp, cohesive artwork tailored to the topic and each scene's role.
- **No Background At All (`remove_background=True`, `image_mode="cutout"`)**: Whenever an image represents a floating object, mascot, gadget, icon-hero, or character cutout over the studio stage, prompt Nano Banana for a clean subject centered on a **solid pure white (`#FFFFFF`) isolated studio background with no ground shadows or clutter**, then set `remove_background=True` and `image_mode="cutout"` on `ScriptScene`. Soctra automatically strips the background locally (`soctra.image_prep`) into a crisp transparent RGBA PNG.
- **Full-Scene / Framed Artwork (`remove_background=False`, `image_mode="framed"`)**: For atmospheric environments, editorial scenes, or dramatic illustrations (`visual_hero`, `visual_gallery`), use `image_mode="framed"` with slow Ken Burns motion.
- Keep visual style consistent across every scene in the video (specify a unified palette and lighting direction in every Nano Banana brief).

## Scene Templates (`video/src/styles/mode6/`)
Never repeat the exact same template back to back:
- `visual_hero` — Opening hook or dramatic full/cutout centerpiece (`badge`, `title`, `sublabel`, `image_path`, `image_mode`).
- `visual_spotlight` — Highlight artwork + up to 3 animated callout pills (`body` / `steps`).
- `visual_stat` — Oversized animated tabular count-up (`number`, `prefix`, `suffix`) paired cleanly above a subject cutout.
- `visual_compare` — Before/After split contrast (`compare_left`/`before` vs `compare_right`/`after`) + center illustration.
- `visual_gallery` — Framed full scene artwork card + numbered step pills (`steps`).
- `visual_cta` — Closing CTA card with glowing accent halo around final artwork + repo/action bar (`body`).

## Production Workflow
1. Research & ground every claim in `ResearchFact` items (`soctra.loops.validate_loops`) and confirm the Loop Map.
2. Generate high-quality scene images with `image-generator` (Nano Banana) one or two at a time, copy/reference the saved artifact file paths into `output/<project>/images/`, and inspect each image at high resolution via `read_file` before rendering.
3. Render with `soctra.pipeline.build_video_from_script(..., theme_mode="mode6", verify_motion=True)` — per-scene `image_path` assets and `remove_background=True` cutouts are handled automatically.
4. Inspect extracted 0.5s check frames for caption/safe-zone clearance and cutout cleanliness, then show the finished video and caption to the user. **Never post without explicit human approval.**
