---
name: soctra-content-engine
description: Research trending topics on Instagram in a local browser, transcribe Reels with Soctra, write original scripts, generate Kokoro voiceovers and Remotion/Blender vertical videos, and publish to TikTok with human approval.
---

# Soctra Content Engine

Use this skill when asked to research trending topics and produce short vertical (9:16, 1080×1920) videos locally.

## Tools Used
- **Browser**: Playwright MCP attached to a dedicated Chrome profile (never the user's main profile).
- **Transcripts**: Soctra (`soctra.transcribe`) to turn Reel links into timestamped transcripts.
- **Voice**: Kokoro-82M (`soctra.voice`) to generate local CPU voiceovers with sentence and word-by-word timing.
- **Video (2D)**: Remotion to build and render vertical 1080×1920 videos from React code.
- **Video (3D)**: SafeBlenderMCP (`smcp`), only when explicitly asked for the 3D style. Use the `render` policy preset with `allow_write` pointing to `[blender].render_dir` (default `output/blender`), configure Blender at `1080×1920` (9:16) and `30 fps` matching Kokoro's duration, and pass the rendered clip/PNGs to `soctra.video_3d.render_blender_3d_video`.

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
