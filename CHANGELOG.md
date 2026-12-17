# Changelog

## 0.5.0 (2026-12-18)
- **Cardless Editorial Motion System (`video/src/`)**:
  - Removed default rounded-rectangle card borders, scene counters, and multi-glow clutter; anchored layouts left-aligned in the top third of the safe box (`x: 64..932`, `y: 140..1310`).
  - Added three full-theme palettes (`PAPER` default, `SWISS`, `EMBER`) in `video/src/theme.ts` with lazy `@remotion/google-fonts` loading (`Bricolage Grotesque` + `JetBrains Mono`, `Archivo` + `IBM Plex Mono`, `Sora` + `Fira Code`) and a `220/150/96/60/38` editorial type scale.
  - Rebuilt `BackgroundStage` with 4 depth layers: drifting spotlight, counterpoint glow, 5%-opacity parallax ghost word, `256px` tiled `grain.png`, and vignette.
  - Rebuilt core scenes without cards: `KineticTextScene` (`MaskLine` + sweeping `Highlight` + self-drawing `EditorialGlyph` via `@remotion/paths`), `BigNumberScene` (`fitText` via `@remotion/layout-utils`, tabular figures, animated fill rule), and `DiagramCard` (vertical `evolvePath` flow with active node highlight and 40% inactive dim).
  - Updated `WordCaptions` and `soctra.video` / `soctra.pipeline` to default to `theme_mode="paper"`.

## 0.4.0 (2026-12-18)
- **Sound Effects & Relative-to-Voice Mixing (`soctra.sfx`)**:
  - Integrated Wyzowl SFX Kit (`CC0-1.0`, pinned commit `92780e7ab0cdfb557497a988089c7412`, documented in `ASSETS.md`).
  - Placed SFX cues at `max(0, event_time - sync.at)` with variant rotation (no back-to-back repeats) and density throttling.
  - Measured voiceover loudness (`measure_audio_lufs`) and mixed SFX relative to voice (`[audio].sfx_relative_db = -10.0`) with speech-interval ducking in `soctra.toml`.
- **Motion Rulebook & 0.5s Frame-Diff Verification (`soctra.motion_check`)**:
  - Enforced hook-first opening, no consecutive duplicate scene types, matching visual icons, and beat spacing.
  - Added `extract_interval_frames` (0.5s intervals) and `verify_rendered_motion` pixel-diff check to catch static renders.
- **Smart Keyword Captions (`soctra.captions` + `WordCaptions.tsx`)**:
  - Capped highlights at 1–2 meaningful keywords per 5-word chunk (numbers, tech terms, action verbs; stopwords excluded) inside the TikTok-safe zone.
  - Improved `soctra.voice` word-timestamp extraction with `vad_filter=True` and script `initial_prompt` alignment.
- **Remotion Stage 1 Motion UI**:
  - Removed slide-deck counters, corner tags, and top progress bar; added continuous camera push-in, `lucide-react` icons (`VisualIcon`), `KineticTextScene`, `BigNumberScene` (integer count-ups), and icon-equipped `DiagramCard`.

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
