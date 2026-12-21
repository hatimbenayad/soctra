---
name: mode3
description: Create a Soctra Mode 3 (Blender 3D compositing via SafeBlenderMCP) vertical 1080x1920 video with Kokoro voiceover, word-highlighted ASS captions, and human approval.
---

# Soctra Mode 3 — Blender 3D (`soctra.video_3d` + `SafeBlenderMCP`)

Use this skill when the user invokes `/mode3` or explicitly asks for a **3D Blender** vertical video.

## Safety & Configuration Rules
- Only use `SafeBlenderMCP` (`smcp`) with its `render` policy preset and `allow_write` scoped strictly to `[blender].render_dir` (default `output/blender`).
- Match Blender render settings to `soctra.video_3d.blender_render_settings(cfg)` (`1080×1920`, 9:16 portrait, `30 fps`, frame count matched to Kokoro voiceover duration).
- Keep everything 100% local. Never download untrusted `.blend` files or execute untrusted Python scripts.

## Production Workflow
1. Write an original script grounded in verified facts and get user approval on the script/storyboard.
2. Generate the local Kokoro voiceover first (`soctra.voice.synthesize_voice`) to lock exact total duration and word timings.
3. Render the 3D scene clip or PNG frame sequence via `SafeBlenderMCP` into `output/blender`.
4. Composite video + voiceover + word-highlighted `.ass` captions via `soctra.video_3d.render_blender_3d_video`.
5. Show the finished video and caption to the user. **Never post without explicit human approval.**
