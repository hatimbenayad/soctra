# Changelog

## 0.9.1 (2026-12-22)
- **CI Packaging Fix (`bugfix/pillow-dependency`)**:
  - Added explicit `Pillow>=10.0.0` and `numpy>=1.26.0` runtime dependencies in `pyproject.toml` so fresh `pip install -e ".[dev]"` environments include `PIL`.
  - Lazy-loaded `PIL.Image` inside `soctra/image_prep.py` with a plain-language `ToolMissingError` guard so importing `soctra` never fails at module collection time.

## 0.9.0 (2026-12-22)
- **Mode 6 — Nano Banana Visual Storyteller (`theme_mode="mode6"` / `"visual"` / `"nanobanana"`)**:
  - Added isolated Remotion visual engine in `video/src/styles/mode6/` (`theme.ts`, `VisualStage.tsx`, `VisualCaptions.tsx`, `scenes.tsx`, `Mode6Video.tsx`) with 6 scene templates (`visual_hero`, `visual_spotlight`, `visual_stat`, `visual_compare`, `visual_gallery`, `visual_cta`), 5 ambient studio accents (`electric`, `coral`, `emerald`, `gold`, `violet`), Ken Burns zoom + floating cutout physics, and TikTok iOS/Android safe-zone captions.
  - Added local background-removal engine in `soctra/image_prep.py` (`remove_image_background`, `prepare_scene_image`) converting custom Nano Banana images into transparent RGBA cutouts via `rembg` neural matting + Pillow/NumPy floodfill fallback with automatic white-halo decontamination and enclosed-hole cleanup, cached by source SHA-256.
  - Extended `ScriptScene`, `SceneSpec`, `render_video()`, and `soctra/motion_check.py` with per-scene `image_path` staging/cleanup, `image_mode`, and automatic `remove_background=True` preprocessing.
  - Added `/mode6` modular agent skill (`.agents/skills/mode6/SKILL.md`), `specs/33-mode6-nano-banana.md`, `DECISIONS.md` (`D-032`), updated `README.md`, and unit tests (`tests/test_mode6_visual.py`).

## 0.8.1 (2026-12-21)
- **Mode 5 TikTok iOS & Android Safe-Zone Captions (`video/src/styles/mode5/`)**:
  - Shifted `TopNarrativeCaptions` down and slightly inward (`topCommentY: 270`, `captionLeft: 100`, `captionRight: 120`, `stageTop: 500`) so top `// comment` headers and live narrative lines clear TikTok's top UI bars on both iPhone (Dynamic Island + Friends tab) and Android (Search bar) without altering the middle desk stage.
- **Mode 3 Stylized 3D Video Workflow (`ahujasid/mcp-for-blender`)**:
  - Updated Mode 3 Blender workflow (`.agents/skills/soctra-content-engine/SKILL.md`, `.agents/skills/mode3/SKILL.md`, `soctra/video_3d.py`, `DECISIONS.md` `D-031`) to drive local Blender Desktop 5.x via `ahujasid/mcp-for-blender` with `BLENDER_MCP_SAFE_MODE=1` and `BLENDER_MCP_DISABLE_TELEMETRY=1` for fast GPU-accelerated EEVEE 30 fps 3D animations, live viewport framing (`look`), and free local/CC0 assets.
- **Flagship Documentation Rewrite (`README.md`, `pyproject.toml`)**:
  - Rewrote `README.md` and package description to present Soctra as an end-to-end 100% free, local AI video & content engine covering all 5 vertical 9:16 production modes, open-loop scripting, Kokoro TTS, Wyzowl CC0 SFX ducking, modular slash skills, multi-source discovery, and reference video forensics.

## 0.8.0 (2026-12-21)
- **Modular Per-Mode & Capability Agent Skills (`.agents/skills/`)**:
  - Added direct slash-invocable skills: `/mode1` (Cardless Editorial Motion with `frontend-design` visual discipline), `/mode2` (Swiss Minimalist `style2`), `/mode3` (Blender 3D), `/mode4` (Apple Keynote + `/brag-slim` launch-video pacing), `/mode5` (Editorial Desk with subject-driven dynamic props), `/soctra-research`, and `/soctra-analyze-ref`.
- **Multi-Source Zero-API Discovery (`soctra.discovery`)**:
  - Added safe `shell=False` subprocess adapter for optional `Panniantong/Agent-Reach` (`discover_topics`, `parse_discovery_json`, `discovery_items_to_facts`) and CLI command `soctra discover <source> <query>` outputting `ResearchFact` items for `soctra.loops`.
- **Reference Video Forensics & Offline `VIDEO.md` Parser (`soctra.ref_analysis`)**:
  - Added pure-Python `parse_video_md` and safe `shell=False` wrapper `analyze_reference_video` for optional `JuneYaooo/rea-video` plus CLI command `soctra analyze-ref <video_or_VIDEO.md>`.

## 0.7.1 (2026-12-21)
- **Mode 5 Subject-Driven Dynamic Props (`feat/mode5-dynamic-props`)**:
  - Replaced hardcoded topic motifs in Mode 5 templates with subject-driven props (`visual_kind`, `screen_kind`, `ink_markup`, and `desk_meta` with dynamic Lucide icons, 6 monitor screen kinds, configurable diagram nodes/toasts, optional progress/keycaps, and selectable hand-drawn red-ink markup).
  - Added Mode 5 subject-driven directing guide in `.agents/skills/soctra-content-engine/SKILL.md`.
  - Synced `soctra.__version__` with `pyproject.toml`.

## 0.7.0 (2026-12-19)
- **Mode 4 — Apple Keynote / Product-Reveal Style (`theme_mode="apple"`)**:
  - Added isolated `video/src/styles/apple/` suite (`theme.ts`, `motion.ts`, `lighting.tsx`, `typography.tsx`, `transitions.tsx`, `TalkingHeadLayer.tsx`, `AppleCaptions.tsx`, `scenes.tsx`, `AppleVideo.tsx`) with Obsidian Dark + Alabaster Light invert, 4 single-hue studio glows (`blue`, `purple`, `amber`, `silver`), critically damped physics springs, blur-to-sharp text reveals, simulated frosted glass with specular light sweeps, 6 Keynote templates (`apple_hero`, `apple_callout` with animated SVG leader lines, `apple_stat`, `apple_compare`, `apple_mockup` with 3D perspective tilt, `apple_outro`), frameless safe-zone captions, and optional `<OffthreadVideo>` talking-head compositing.
  - Added soft Apple SFX profile (`profile="apple"` in `soctra/sfx.py`), calm hold profile in `soctra/motion_check.py`, optional `30`/`60` fps override in `Root.tsx`/`soctra/video.py`, and JSON plan runner `soctra/apple_plan.py` + `soctra render-plan <plan.json>` CLI command.
- **Mode 5 — Editorial Desk / Graph-Paper & Red-Ink Markup (`theme_mode="mode5"` / `"desk"`)**:
  - Added isolated `video/src/styles/mode5/` suite (`theme.ts`, `ink.tsx`, `PaperStage.tsx`, `TopNarrativeCaptions.tsx`, `scenesCore.tsx`, `scenesExtra.tsx`, `scenes.tsx`, `Mode5Video.tsx`) featuring a warm ivory graph-paper canvas, top-anchored mixed `Inter` + crimson italic `Instrument Serif` live narration with `// comment` headers, animated `@remotion/paths` hand-drawn red-ink SVGs (`InkStrike`, `InkUnderline`, `InkCircle`, `InkCrossX`, `InkDashedArrow`, `RedTapeBadge`), optional bottom-right `presenter_image` slot, and 8 templates (`desk_strike_swap`, `desk_repo_card`, `desk_monitor`, `desk_terminal_install`, `desk_torn_paper`, `desk_key_card`, `desk_fallback_diagram`, `desk_social_cta`).
  - Added tactile desk SFX profile (`profile="desk"` using Wyzowl CC0 `writing-marker-*`, `writing-pen-*`, and `keyboard-*` clips) and a Mode-5-only Kokoro cadence bump (`1.07×`) while keeping Modes 1–4 untouched.
- **CI Stability**:
  - Installed `video/` Node dependencies in CI and guarded missing `node_modules` in SVGO asset tests (`bugfix/ci-video-deps`).

## 0.6.0 (2026-12-18)
- **Style 2 — Swiss Editorial Motion-Design System (`theme_mode="style2"`)**:
  - Kept **Style 1** (`paper`, `swiss`, `ember`) completely intact and added `video/src/styles/style2/` (`theme.ts`, `animations.ts`, `transitions.tsx`, `graphics.tsx`, `typography.tsx`, `media.tsx`, `scenes.tsx`, `Style2Video.tsx`).
  - Uses warm off-white `#FAF8F5` + pitch-black `#0D0D0D` + coral `#FF5A36` + subtle drifting architectural grid, `Space Grotesk` + `Inter` + `IBM Plex Mono`, mixed-weight headlines (`**bold**` spans), `CoralStarburst`, `BrowserMockup`, `SmartphoneMockup`, `FloatingScreenshot`, and 6 art-directed compositions (`centered`, `asymmetric`, `mockup`, `oversized_stat`, `concept_diagram`, `comparison`).
- **Honest Open-and-Close Loop Scripting (`soctra.loops`)**:
  - Added `ResearchFact`, `LoopBeat`, `validate_loops`, `generate_loop_script` (3-retry validator loop), and `format_loop_map` table with mandatory research `fact_id` grounding and `[loops]` config in `soctra.toml`.
  - Added `beats_to_script_scenes` & `build_video_from_loops` with `250ms` silence pauses before answer beats, `loop_open` / `loop_reveal` Wyzowl SFX cues, `reveal_word` promotion in `soctra.captions`, and blurred `LoopTeasePill` + timed reveal reactions in Remotion.
- **Curated Asset Library (`soctra.assets`, `soctra.assets_import`, `<Illustration>`)**:
  - Built 168-asset MIT library (`117` Tabler stroked `drawable: true` + `51` Phosphor flat) with license proof files (`assets/library/licenses/`), SHA-256 verification, SVGO cleaner (`video/scripts/clean_svg.mjs`, `<200 KB`, scripts/links stripped, shapes converted to paths), `KEYWORD_SYNONYMS`, missing-keyword logging, single-family enforcement, and interactive [contact-sheet.html](assets/library/contact-sheet.html).
  - Made icons and illustrations strictly opt-in (`soctra/motion_check.py`, `KineticTextScene.tsx`, numbered `DiagramCard.tsx` steps by default).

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
