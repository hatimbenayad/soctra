# Changelog

## 0.3.0 (2026-12-18)
- Upgraded Remotion 1080×1920 templates to **v2 motion design** (`video/src/`):
  - Living `BackgroundStage` with drifting grid, radial glow, floating particles, top progress bar, and scene counter.
  - Smooth `SceneFrame` enter/exit transitions (slide, scale, fade).
  - Kinetic word-by-word `PopupBadge`, staggered `PanelCard` & `TableCard` with active-item sweep, and typed syntax-highlighted `CodeCard`.
  - New `DiagramCard` (`type="diagram"`) with self-drawing arrows, traveling pulse dots, and glowing active nodes.
  - New `StatCard` (`type="stat"`) with eased count-up metrics and animated comparison bars.
  - Added strict scene validation for `diagram` (2–6 non-empty steps) and `stat` (1–5 numeric items) in `soctra.video` and `soctra.pipeline`.
- Added `[blender]` config (`1080×1920`, `30 fps`, `output/blender`) and `SafeBlenderMCP` (`smcp`) integration workflow (`blender_render_settings`).

## 0.2.0 (2026-12-17)
- Added `soctra-content-engine` agent skill (`.agents/skills/soctra-content-engine/SKILL.md`) and `[research]` budget config.
- Added local `Kokoro-82M` (`kokoro-onnx`) TTS with word-by-word timing (`soctra.voice`).
- Added Remotion `1080×1920` minimal 2D panel templates (`video/`) with single `theme.ts` and `soctra.video`.
- Added Instagram research budget, anomaly stop guardrails, and engagement ranker (`soctra.research`).
- Added end-to-end script-to-video pipeline with frame check and approval gate (`soctra.pipeline`).
- Added TikTok publish prep and mandatory human-approval gate (`soctra.publish`).
- Added optional Blender 3D clip/frame compositor with word-highlighted `.ass` captions (`soctra.video_3d`).

## 0.1.0 (2026-12-17)
- Initial release of Soctra following AI-DLC + SDD methodology (`/specs/` and `DECISIONS.md`).
- Added `config` and `models` (`soctra.toml` support, `SoctraError` hierarchy).
- Added `url_parser` for YouTube, Instagram, TikTok, and X video links.
- Added `(platform, video_id)` file cache (`TranscriptCache`).
- Added `media` pipeline (`yt-dlp` YouTube captions-first, audio-only download, `ffmpeg` 16 kHz mono WAV conversion, temp cleanup).
- Added `transcriber` (`faster-whisper` local CPU inference with `vad_filter=True`).
- Added `exporters` (`.txt`, `.md`, `.srt`, `.json`).
- Added `TranscriptQueue`, `transcribe`, and `transcribe_batch` public API.
- Added `cli` (`soctra`) and `updater` (`soctra update-ytdlp` + startup version check).
