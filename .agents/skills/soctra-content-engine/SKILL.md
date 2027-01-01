---
name: soctra-content-engine
description: Research trending topics on Instagram in a local browser, transcribe Reels with Soctra, write original scripts, generate Kokoro voiceovers and Remotion/Blender vertical videos, and publish to TikTok with human approval.
---

# Soctra Content Engine

Use this skill when asked to research trending topics and produce short vertical (9:16, 1080×1920) videos locally.

## Tools Used
- **Modular Mode & Capability Skills**: Route directly to `/mode1` (Cardless Editorial `paper`/`swiss`/`ember`), `/mode2` (Swiss Minimalist `style2`), `/mode3` (Blender 3D), `/mode4` (Apple Keynote & launch videos), `/mode5` (Editorial Desk graph-paper), `/mode6` (Nano Banana Visual Storyteller with optional transparent cutouts), `/mode7` (Creator waist-up presenter + dark IDE walkthrough), `/mode8` (Voice Studio & real-voice bridge), `/soctra-research` (multi-platform zero-API discovery via `Agent-Reach` + budgeted Instagram Reels), and `/soctra-analyze-ref` (shot-by-shot reference video forensics via `rea-video` / `VIDEO.md`).
- **Browser**: Playwright MCP attached to a dedicated Chrome profile (never the user's main profile).
- **Discovery & Reference Forensics**: `soctra.discovery` (`soctra discover <source> <query>`) and `soctra.ref_analysis` (`soctra analyze-ref <video_or_videomd>`).
- **Transcripts**: Soctra (`soctra.transcribe`) to turn Reel links into timestamped transcripts.
- **Voice (Synthesized OR User's Own Recording)**: Kokoro-82M (`soctra.voice`) for AI narration, **or** Mode 8 Real-Voice Bridge (`voice_result_from_recording` / `build_video_from_recording` / `soctra voice-analyze`) whenever the user provides their own voice audio recording so **all** modes keep their real voice intact.
- **Video (2D)**: Remotion to build and render vertical 1080×1920 videos from React code.
- **Video (3D)**: `ahujasid/mcp-for-blender` (`blender` MCP server connected to local Blender Desktop for GPU-accelerated EEVEE rendering, live viewport framing, and free Poly Haven / Poly Pizza CC0 assets), only when explicitly asked for the 3D style. Always run with `BLENDER_MCP_SAFE_MODE=1` and `BLENDER_MCP_DISABLE_TELEMETRY=1`, ignore paid/cloud generation tools (`render_cloud`, Meshy, Tripo, Hunyuan, WorldLabs), configure Blender at `1080×1920` (9:16) and `30 fps` matching Kokoro's duration, render into `[blender].render_dir` (default `output/blender`), and pass the rendered clip/PNGs to `soctra.video_3d.render_blender_3d_video`.

## Method & Privacy
- Follow **AI-DLC + SDD**: for any new feature, write the spec in `/specs/` first and wait for user approval before writing code. Keep `DECISIONS.md` updated.
- **Everything stays local.** No paid services, no cloud servers, and no uploading user data anywhere.
- **Be honest** when something fails or when you are unsure.

## Research Rules
1. Search the given topic on Instagram in the dedicated browser profile.
2. For each Reel inspected, record: link, creator, caption, and any visible likes and comments. Run Soctra to get its spoken transcript.
3. Read the transcript and caption to understand the topic. Rank topics by estimated virality using visible numbers (e.g., likes-to-comments ratio), and state clearly that this is an estimate.
4. **Stay within the configured budget** in `soctra.toml` under `[research]`:
   - `max_reels_per_session` (default: `30`)
   - `max_sessions_per_day` (default: `2`)
   Stop for the session/day as soon as the cap is reached.
5. **Act like a patient person**: pause for random, varied lengths between actions, watch for a few seconds, and never run in fast bursts.
6. **Stop immediately on anomalies**: if you see a captcha, warning, login challenge, or forced re-login, stop immediately and tell the user. Never retry or work around it.

## Creation & Copyright Rules
1. **Copyright rule**: Use ideas and facts only. **Never copy another creator's footage, voices, music, or words.**
2. Write an original script split into short scenes.
3. Generate the voiceover with Kokoro first, and time every scene and word-highlighted caption to the voice.
4. Build each scene in Remotion as a vertical `1080×1920` video: minimal, readable, with flat panels, code cards, small tables, simple icons/drawings, and pop-ups. Keep all colors and fonts in a single theme file.
5. Render the video, then inspect it frame by frame for text that is cut off or unreadable.

## Publishing Rules
1. Show the finished video and caption to the user first.
2. Only after the user explicitly says yes, upload it through the browser to TikTok.
3. **Never post without explicit human approval.**

## Mode 5 (`theme_mode="mode5"` / `"desk"`) Subject-Driven Directing Guide
When producing a **Mode 5 (Editorial Desk)** video, NEVER reuse hardcoded motifs from past demos (no default AI orbs, no fake offline toasts, no fake `Ctrl+V` / `Installed` bars when unrelated). Compose every scene's props dynamically to match the topic:
- Pick only the `desk_*` templates that fit the story (`desk_strike_swap`, `desk_repo_card`, `desk_monitor`, `desk_torn_paper`, `desk_terminal_install`, `desk_key_card`, `desk_fallback_diagram`, `desk_social_cta`).
- Set `visual_kind` (`"icon"`, `"screenshot"`, `"badge_grid"`, `"none"`, or `"orb"` ONLY for voice/orb topics) and `icon` / `desk_meta.icon` (`shield`, `database`, `code`, `dollar`, `chart`, `lock`, `rocket`, `cpu`, `mail`, `calendar`, etc.).
- On `desk_monitor`, choose `screen_kind` to match what is being discussed: `"code"` (syntax-highlighted editor + `desk_meta.callout`), `"chart"` (animated `bars`), `"inbox"` (red-circled row), `"calendar"`, `"screenshot"`, or `"app"`.
- On `desk_fallback_diagram`, populate `desk_meta.diagram` (`top_label`, `top_status`, `left_node`, `left_icon`, `right_node`, `right_icon`, and optional `toast_title`/`toast_sub`) specifically for the topic's architecture or comparison.
- On `desk_terminal_install`, set `desk_meta.show_progress` / `progress_label` / `show_keycaps` only when relevant to the subject.
- Control hand-drawn crimson pen emphasis per scene via `ink_markup` (`"auto"`, `"strike"`, `"circle"`, `"underline"`, `"double_underline"`, `"cross_x"`, `"arrow"`, `"none"`).
