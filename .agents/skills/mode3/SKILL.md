---
name: mode3
description: Create a Soctra Mode 3 (Stylized Blender 3D video via ahujasid/mcp-for-blender) vertical 1080x1920 video with Kokoro voiceover, word-highlighted ASS captions, and human approval.
---

# Soctra Mode 3 — Blender 3D (`soctra.video_3d` + `ahujasid/mcp-for-blender`)

Use this skill when the user invokes `/mode3` or explicitly asks for a **3D Blender** vertical video.

## Safety & Configuration Rules
- Drive local Blender Desktop (5.x) via `ahujasid/mcp-for-blender` (`blender` MCP server) with `BLENDER_MCP_SAFE_MODE=1` and `BLENDER_MCP_DISABLE_TELEMETRY=1`.
- Keep everything 100% free and local: use local Blender modeling/animation + free CC0 Poly Haven / Poly Pizza assets only, and ignore optional paid/cloud generation tools (`render_cloud`, Meshy, Tripo, Hunyuan, WorldLabs).
- Match Blender render settings to `soctra.video_3d.blender_render_settings(cfg)` (`1080×1920`, 9:16 portrait, `30 fps`, GPU EEVEE rendering, frame count matched to Kokoro voiceover duration).

## Production Workflow
1. Write an original script grounded in verified facts and get user approval on the script/storyboard.
2. Generate the local Kokoro voiceover first (`soctra.voice.synthesize_voice`) to lock exact total duration and word timings.
3. Build, animate, verify with `look()`, and render the 3D scene clip or PNG frame sequence in Blender into `[blender].render_dir` (default `output/blender`).
4. Composite video + voiceover + SFX + word-highlighted `.ass` captions via `soctra.video_3d.render_blender_3d_video`.
5. Show the finished video and caption to the user. **Never post without explicit human approval.**
