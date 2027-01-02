# Soctra Architecture & Design Decisions

This log records key technical choices made during the design and construction of Soctra, along with their rationale.

---

## D-001: Use `yt-dlp` for YouTube Captions (No Extra Transcript Library)
- **Choice**: Use `yt-dlp` (`--write-subs` / `--write-auto-subs` with `--skip-download`) to fetch existing YouTube captions instead of adding `youtube-transcript-api`.
- **Why**: `yt-dlp` is already required for Instagram, TikTok, X, and YouTube audio fallback. Using it for YouTube captions avoids an extra dependency. Because Soctra runs locally on a home connection, cloud-IP blocking issues affecting other libraries do not apply.

## D-002: Use `soctra.toml` for Configuration
- **Choice**: Store user configuration in `soctra.toml` using Python's standard-library `tomllib` (Python 3.11+).
- **Why**: Zero external dependencies, human-readable and easy to edit by hand, and native support in modern Python.

## D-003: Dual Interface — Importable Python Library + Thin CLI
- **Choice**: Build Soctra as an importable Python package (`soctra`) with a clean, UI-independent API (`transcribe`, `transcribe_batch`), plus a thin CLI (`soctra`) for standalone use, testing, and `yt-dlp` updates.
- **Why**: The larger private software imports Soctra directly without any CLI/terminal coupling, while the CLI enables standalone usage, manual testing, and running `soctra update-ytdlp`.

## D-004: Local Speech-to-Text with `faster-whisper` and Built-In Silero VAD
- **Choice**: Use `faster-whisper` with `vad_filter=True`, defaulting to `model="small"`, `device="cpu"`, and `compute_type="int8"`.
- **Why**: Free, open-source, runs locally on CPU with good speed/accuracy trade-off (`int8` quantization on CPU), and `vad_filter=True` prevents hallucinated text on silence or music-only segments.

## D-005: Audio Normalization via `ffmpeg` to 16 kHz Mono PCM WAV
- **Choice**: Convert downloaded audio to 16 kHz, mono, 16-bit PCM `.wav` using `ffmpeg` before passing it to `faster-whisper`.
- **Why**: Social platforms serve varied container/codec formats (`.m4a`, `.webm`, `.mp4` audio, `.opus`). Standardizing to 16 kHz mono WAV guarantees deterministic input for `faster-whisper`.

## D-006: Cache Keyed by `(platform, video_id)`
- **Choice**: Store cached transcripts under `<cache_dir>/<platform>/<video_id>/transcript.json` (plus exported `.txt`, `.md`, `.srt`).
- **Why**: Video IDs are only guaranteed unique within a platform. Keying by `(platform, video_id)` prevents collisions across platforms while ensuring the same video is never downloaded or transcribed twice—even if shared with different tracking query parameters.

## D-007: Sequential Background Worker Queue with Progress Callbacks
- **Choice**: Process queued jobs in a background worker thread (`queue.Queue`) with thread-safe status/progress callbacks, defaulting to sequential transcription on CPU.
- **Why**: CPU transcription is compute-bound; running multiple `faster-whisper` instances concurrently on CPU causes memory thrashing and slower throughput. A background worker thread keeps the caller non-blocking while processing jobs reliably in order.

## D-008: Plain-Language Error Hierarchy (`SoctraError`)
- **Choice**: Define explicit exception subclasses (`UnsupportedURLError`, `PrivateVideoError`, `VideoNotFoundError`, `NoSpeechError`, `NetworkError`, `ToolMissingError`, `CookiesRequiredError`, `ConfigError`) that carry plain-language messages.
- **Why**: Both the parent software and CLI can handle failures cleanly without raw stack traces or crashes, and batch jobs can record per-item errors without aborting the queue.

## D-009: Load Prepared 16 kHz Mono WAV via `wave` + `numpy` for `faster-whisper`
- **Choice**: Read the `ffmpeg`-converted 16 kHz mono 16-bit PCM `.wav` using Python's standard-library `wave` + `numpy` into a `float32` array before calling `WhisperModel.transcribe`.
- **Why**: `faster-whisper 1.2.1` calls `av.open(..., metadata_errors="ignore")`, which raises `TypeError` with `av >= 19`. Passing a `float32` NumPy array bypasses `av.open` completely while keeping `ffmpeg` as the single audio decoder.

## D-010: Versioned Content Engine Skill in `.agents/skills/soctra-content-engine/SKILL.md`
- **Choice**: Store the `Soctra Content Engine` skill inside the repository at `.agents/skills/soctra-content-engine/SKILL.md`.
- **Why**: Keeping it in-repo versions the research, creation, and publishing rules alongside the code and ensures any coding agent opening the workspace discovers it automatically.

## D-011: Local Voiceover with `Kokoro-82M` and Word-by-Word Timing
- **Choice**: Use `Kokoro-82M` (Apache 2.0) on CPU via a `[voice]` table (`lang`, `name`, `speed`) in `soctra.toml`, exporting both a 24 kHz `.wav` and `.timing.json` with per-sentence and word-by-word timestamps (using Soctra's `faster-whisper` `word_timestamps=True` whenever Kokoro does not provide word timings).
- **Why**: Apache 2.0 weights are safe for commercial use, `[voice]` keeps `soctra.toml` clean, and word-by-word timing is required for TikTok-style highlighted captions.

## D-012: Configurable Research Session/Daily Budget in `soctra.toml`
- **Choice**: Store `max_reels_per_session` (default `30`) and `max_sessions_per_day` (default `2`) under `[research]` in `soctra.toml`.
- **Why**: Keeps rate-limiting budgets easy to adjust without editing code or the agent skill.

## D-013: Use `kokoro-onnx` for Kokoro-82M Synthesis on Python 3.13+
- **Choice**: Use `kokoro-onnx` (`onnxruntime` + `espeakng-loader`) as the primary Kokoro-82M runtime, auto-caching `kokoro-v1.0.onnx` and `voices-v1.0.bin` in `<cache_dir>/kokoro/`.
- **Why**: The PyTorch `kokoro` package requires Python `<3.13`, whereas `kokoro-onnx` runs the exact same Apache 2.0 Kokoro-82M weights on Python 3.13+ and shares `onnxruntime` with `faster-whisper`.

## D-014: Remotion 1080×1920 2D Template Library with Single `theme.ts`
- **Choice**: House the Remotion project in `video/` with all colors, fonts, and safe-zone dimensions in `video/src/theme.ts`, driven from Python via `soctra/video.py` (`render_video`).
- **Why**: Keeps visual styling isolated in one file so colors/fonts can change without rewriting scenes, while Python remains the single orchestration entrypoint.

## D-015: Keep Soctra in Python; Integrate `SafeBlenderMCP` (`smcp`) Unmodified
- **Choice**: Keep Soctra's orchestration in Python and integrate `SafeBlenderMCP` (`smcp`) as an external MCP server using its `render` policy preset + `[blender]` settings (`1080×1920`, `30 fps`, `output/blender`) in `soctra.toml`.
- **Why**: Heavy compute in Soctra (`faster-whisper`, `kokoro-onnx`, `ffmpeg`, Remotion) already runs in native C/C++/Chromium, and `yt-dlp` has no Rust equivalent for fast-changing social platforms. Keeping `smcp` unmodified preserves its security invariants (`policy.toml`, path jail, IPC auth).

## D-016: Remotion v2 — Motion-First Templates with `diagram` and `stat` Scenes
- **Choice**: Upgrade the Remotion templates with a living background stage, scene enter/exit transitions, staggered per-element animation, typed/syntax-colored code, and `diagram` / `stat` scenes.
- **Why**: Visual explainers let the video show how something works rather than only listing text.

## D-017: Relative-to-Voice SFX Placement & Sample-Accurate Mixing (`soctra.sfx`)
- **Choice**: Use Wyzowl SFX Kit (`CC0-1.0`, pinned commit `92780e7ab0cdfb557497a988089c7412`), place every cue at `max(0, event_time - sync.at)` (trimming negative starts), compute gain **relative to measured voice loudness** (`(voice_lufs + sfx_relative_db) - entry.lufs`, default `-10 dB` under voice), and mix/duck in Python/NumPy at 48 kHz stereo using `words` speech intervals + `under_voiceover_db`.
- **Why**: SFX Kit files are already mastered between `-30` and `-17` LUFS; subtracting a fixed `-14 dB` would bury quieter pops/clicks. Relative loudness + per-sound `under_voiceover_db` ducking keeps SFX crisp while preserving voice clarity, and sample-accurate NumPy mixing avoids brittle `ffmpeg` filtergraph quoting/limits.

## D-018: Cardless Editorial Motion System (`SWISS`, `PAPER`, `EMBER`)
- **Choice**: Drop generic centered rounded-rectangle cards in favor of left-aligned, top-third-anchored typography (`220/150/96/60/38` scale) directly on a 4-layer `BackgroundStage` (spotlight, ghost word parallax, `grain.png`, vignette), using `@remotion/google-fonts`, `@remotion/layout-utils` (`fitText`), and `@remotion/paths` (`evolvePath`).
- **Why**: Eliminates the "slide deck of glowing dark boxes" look, enforces a max-1-glow budget per frame, and lets the user compare `SWISS`, `PAPER`, and `EMBER` via real rendered still frames before locking the default theme.

## D-016: Remotion v2 — Motion-First Templates with `diagram` and `stat` Scenes
- **Choice**: Upgrade the Remotion templates with a living background stage (drifting grid, glow, particles, progress bar, scene counter), scene enter/exit transitions, staggered per-element animation, typed/syntax-colored code, and two new explainer scene types: `diagram` (animated node → arrow flow) and `stat` (count-up bars). All colors/glows stay in `video/src/theme.ts`.
- **Why**: The v1 output was static and bland (user feedback). Visual explainers (`diagram`, `stat`) let the video *show* how something works rather than only listing text, while Kokoro voice, scene structure and word-highlighted captions (all approved by the user) are unchanged.
- **Validation**: `diagram` requires 2-6 non-empty steps; `stat` requires 1-5 stats with a label and numeric value, so bad agent output fails fast with a plain-language `SoctraError` instead of a broken render.

### D-018: Cardless Editorial Motion System (`feat/editorial-ui`)
- **Choice**: Remove default rounded-rectangle cards/borders, scene counters, and multi-glow clutter. Adopt a 3-level editorial type scale (`220/150/96/60/38`), left-aligned top-third anchor inside the safe box (`x: 64..932`, `y: 140..1310`), 4-layer `BackgroundStage` (spotlight, counterpoint glow, 5% parallax ghost word, `256px` tiled `grain.png`, vignette), `@remotion/google-fonts`, `@remotion/layout-utils` (`fitText`), and `@remotion/paths` (`evolvePath`, `getPointAtLength`).
- **Why**: Full-screen typography, real SVG motion, and restrained emphasis (max 1 glow per frame) replace the generic template-card look while preserving Kokoro voice, Wyzowl SFX mix/ducking, keyword captions, and `ExplainerProps`/`SceneSpec` compatibility.

### D-019: PAPER Selected as Default Editorial Theme
- **Choice**: Lock `PAPER` (`#F2EDE4` warm paper, `#14110F` ink, `#E8452C` vermilion accent, `#2B3A67` secondary, `#FFD84D` highlighter, `Bricolage Grotesque` + `JetBrains Mono`) as the default `theme_mode` in `soctra/video.py` and `soctra/pipeline.py`, while keeping `SWISS` and `EMBER` available.
- **Why**: User reviewed all 9 rendered preview stills (`SWISS`, `PAPER`, `EMBER` × `hook`, `bignum`, `diagram`) and selected `PAPER`.

### D-023: Honest Open-and-Close Loop Scripting & Scene Mapping (`feat/open-loops`)
- **Choice**: Structure every script as 5–8 sourced `LoopBeat`s validated by `soctra/loops.py` (`validate_loops`) with mandatory `fact_id` grounding, max 10-word opening hook, max 2-beat loop delay, retry loop (up to 3 retries), mandatory human Loop Map approval gate before voice/render, `250ms` audio silence gap before answers, `loop_open`/`loop_reveal` SFX cues synced to `reveal_word` word timestamps, visual tease/reveal effects in Paper & Ink, and `reveal_word` promotion in keyword captions.
- **Why**: Eliminates aimless fact listing by creating curiosity chains while hard-enforcing factual honesty and preventing unverified claims or clickbait.

### D-024: Style 2 — Swiss Editorial Motion-Design System (`feat/style2-editorial`)
- **Choice**: Keep Style 1 (`paper`, `swiss`, `ember`) completely intact and implement **Style 2** (`theme_mode="style2"`) inside an isolated `video/src/styles/style2/` module suite (`theme.ts`, `animations.ts`, `transitions.tsx`, `graphics.tsx`, `typography.tsx`, `media.tsx`, `scenes.tsx`, `Style2Video.tsx`) using `Space Grotesk`, `Inter`, `IBM Plex Mono`, mixed-weight headlines, coral starbursts, floating browser/smartphone mockups, and 6 distinct art-directed compositions.
- **Why**: Preserves approved Style 1 while delivering a distinct ultra-clean Swiss minimalist editorial alternative driven by negative space, mixed typography weights, subtle architectural grids, and product mockups.

### D-025: Mode 4 — Apple Keynote / Product-Reveal Style (`feat/mode4-apple`)
- **Choice**: Add `theme_mode="apple"` inside an isolated `video/src/styles/apple/` module (`theme.ts`, `motion.ts`, `lighting.tsx`, `typography.tsx`, `transitions.tsx`, `TalkingHeadLayer.tsx`, `AppleCaptions.tsx`, `scenes.tsx`, `AppleVideo.tsx`) alongside `soctra/apple_plan.py`, an `"apple"` subtle SFX profile in `soctra/sfx.py`, a calm motion profile in `soctra/motion_check.py`, and a `soctra render-plan` CLI entrypoint. Keep `30 fps` as default with optional `fps` prop override (`30` or `60`), use `Inter` + `JetBrains Mono` (free license alternative to SF Pro), simulate glass with translucent gradients + specular borders (avoiding slow CPU `backdrop-filter`), and support both Kokoro-narrated scripts and talking-head `<OffthreadVideo>` footage.
- **Why**: Delivers an authentic Apple product-reveal visual mode (obsidian dark canvas, single soft radial glow, critically damped springs, specular sweeps, 3D-tilted mockups, animated SVG callouts, minimal captions, subtle sound design) while keeping Modes 1, 2, and 3 100% untouched and CPU render times fast.

### D-026: Mode 5 — Editorial Desk / Graph-Paper & Red-Ink Markup (`feat/mode5-editorial-desk`)
- **Choice**: Implement Mode 5 (`theme_mode="mode5"` / `"desk"`) inside an isolated `video/src/styles/mode5/` module (`theme.ts`, `ink.tsx`, `PaperStage.tsx`, `TopNarrativeCaptions.tsx`, `scenes.tsx`, `Mode5Video.tsx`) featuring a warm ivory graph-paper canvas, top-anchored mixed `Inter` + crimson italic `Instrument Serif` live captions with `// comment` headers, animated `@remotion/paths` hand-drawn red-ink SVG markup, 8 tactile cutout/monitor/terminal/diagram templates, Wyzowl `writing-marker-*` / `writing-pen-*` / `keyboard-*` SFX (`profile="desk"`), a Mode-5-only Kokoro speed bump (`1.07`), and a clean default bottom-right with an optional `presenter_image` prop for the user's future custom avatar.
- **Why**: Captures the high-retention tactile desk/whiteboard aesthetic analyzed in `examp.mp4` without copying any creator's avatar or content, while keeping Modes 1–4 completely isolated and unaffected.

### D-027: Mode 5 Subject-Driven Dynamic Props (`feat/mode5-dynamic-props`)
- **Choice**: Remove topic-specific hardcoded visuals from Mode 5 (`desk_strike_swap` orb, `desk_monitor` fixed app card + orb, `desk_terminal_install` mandatory `Ctrl+V` / `Installed` bar, `desk_fallback_diagram` hardcoded `"No internet access"` / `"CPU"` labels). Replace them with subject-driven props (`visual_kind`, `screen_kind`, `ink_markup`, and `desk_meta` with dynamic Lucide icons, 6 monitor screen kinds, configurable diagram nodes/toasts, optional progress/keycaps, and selectable hand-drawn ink markup), plus a Mode 5 directing guide in `.agents/skills/soctra-content-engine/SKILL.md`.
- **Why**: Ensures Mode 5 adapts authentically to any subject (databases, compilers, finance, security, AI, etc.) rather than repeating Ultron/offline-AI motifs across unrelated videos.

### D-028: Modular Per-Mode & Capability Agent Skills (`.agents/skills/`)
- **Choice**: Split directing and workflow guidance into focused, slash-invocable skills (`/mode1`, `/mode2`, `/mode3`, `/mode4`, `/mode5`, `/soctra-research`, `/soctra-analyze-ref`) while keeping `.agents/skills/soctra-content-engine/SKILL.md` as the master router. Incorporate `frontend-design` anti-slop typography/contrast rules (`anthropics/skills`, Apache-2.0) and `/brag-slim` 20–30 s launch-video storyboarding cadence (`latent-spaces/brag`, MIT).
- **Why**: Lets the user invoke a specific visual mode or research/analysis stage directly (e.g. `/mode5`) with zero extra runtime dependencies while keeping all copyright, privacy, and human-approval guardrails enforced.

### D-029: Safe Subprocess Adapter for Multi-Source Discovery (`soctra.discovery` / `Agent-Reach`)
- **Choice**: Integrate `Panniantong/Agent-Reach` (MIT) as an optional external CLI invoked strictly via `subprocess.run(..., shell=False, timeout=...)` in `soctra/discovery.py`, converting JSON results directly into `ResearchFact` objects for `soctra.loops.validate_loops`. Do not add `agent-reach` to `pyproject.toml`.
- **Why**: Extends topic and fact discovery to Reddit, X, YouTube, GitHub, and web search with zero paid API keys while isolating `Agent-Reach`'s pinned `yt-dlp` dependency from Soctra's `soctra update-ytdlp` workflow.

### D-030: Reference Video Forensics & Offline `VIDEO.md` Parser (`soctra.ref_analysis` / `rea-video`)
- **Choice**: Add a pure-Python `VIDEO.md` parser (`parse_video_md`) plus a safe `shell=False` subprocess wrapper (`analyze_reference_video`) for `JuneYaooo/rea-video` (Apache-2.0) in `soctra/ref_analysis.py` and CLI command `soctra analyze-ref <video_or_videomd>`.
- **Why**: Automates structural shot-by-shot pacing and production-method analysis (formalizing `specs/18-visual-inspiration.md`) without requiring `rea-video` to be installed when parsing existing `VIDEO.md` files, and strictly extracts timing/structure only to preserve copyright compliance.

### D-031: Switch Mode 3 3D Video Workflow to `ahujasid/mcp-for-blender` (`feat/mcp-for-blender`)
- **Choice**: Adopt `ahujasid/mcp-for-blender` (installed in a dedicated isolated venv at `~/.mcp-for-blender/.venv` and wired into `~/.gemini/config/mcp_config.json` as `"blender"`) as the active Blender MCP for Mode 3 3D explanatory/cartoon videos, enforcing `BLENDER_MCP_SAFE_MODE=1` and `BLENDER_MCP_DISABLE_TELEMETRY=1`, and restricting asset sourcing to local Blender + free Poly Haven / Poly Pizza assets (ignoring optional paid/cloud tools). Keep `safe-blender-mcp/` untouched in the repo as legacy reference.
- **Why**: Mode 3 targets stylized 3D animated explainer videos (like `examp2.mp4`), not game-engine assets. Driving local Blender Desktop directly unlocks GPU-accelerated EEVEE rendering for 30 fps multi-shot animation, live viewport framing (`look`), built-in animation/rigging/materials guides, and free environment/prop sourcing, while `safe_mode` and telemetry opt-out preserve Soctra's local-only safety and privacy guarantees.

### D-032: Mode 6 — Nano Banana Visual Storyteller & Local Transparent Cutout Pipeline (`feat/mode6-nano-banana`)
- **Choice**: Add `theme_mode="mode6"` (aliases `"visual"`, `"nanobanana"`) inside an isolated `video/src/styles/mode6/` module (`theme.ts`, `VisualStage.tsx`, `VisualCaptions.tsx`, `scenes.tsx`, `Mode6Video.tsx`) paired with `soctra/image_prep.py`, safe per-scene `image_path` staging in `soctra/video.py`, `remove_background` automation in `soctra/pipeline.py`, and `.agents/skills/mode6/SKILL.md`.
- **Why**: Lets agents generate high-craft topic-matched artwork via Nano Banana (`image-generator`), strip image backgrounds cleanly on CPU via local `rembg` (with Pillow/NumPy floodfill fallback) into transparent RGBA PNG cutouts whenever needed, and composite them with spring motion, Ken Burns drift, Wyzowl CC0 SFX, and TikTok-safe captions without altering Modes 1–5.

### D-033: Hybrid Multi-Platform Publishing Architecture (`feat/multi-platform-publishing`)
- **Choice**: Implement Option 3 ("Official-Inbox + Local-Supervised Drafts") natively inside `soctra/publishers/` (`base.py`, `secrets.py`, `ledger.py`, `tiktok.py`, `instagram.py`, `x_twitter.py`, `reddit.py`, `__init__.py`), configured via a non-secret `[publish]` table in `soctra.toml` and exposed via `soctra publish`. Default to `draft_only = true`, TikTok official `MEDIA_UPLOAD` Drafts/Inbox API (`api_draft`), Instagram official Meta Graph API Development Mode (`graph_dev`), and `$0` local-supervised browser staging (`browser_stage`) for X and Reddit (with optional `api_v2` / `praw` drivers). Use lightweight `httpx` for official REST calls and lazy-import optional `keyring`/`praw`. Keep `soctra/publish.py` untouched for backward compatibility.
- **Why**: Avoids Postiz's heavy AGPL-3.0 + 4-container Docker stack and avoids high-ban-risk unofficial private-API libraries (`instagrapi`), while guaranteeing `$0` default operation on Windows, idempotent duplicate prevention via `.soctra_cache/publish_ledger.jsonl`, daily rate caps, randomized jitter, OS Credential Manager / env-var secret isolation, and fail-closed human approval before any live post.

### D-034: Minimalist Tactile Motion Default Mode (`feat/default-tactile-mode`)
- **Choice**: Introduce `theme_mode="default"` inside an isolated `video/src/styles/default/` module (`theme.ts`, `Stage.tsx`, `HeaderText.tsx`, `Cursor.tsx`, `scenes.tsx`, `DefaultVideo.tsx`) featuring a minimalist white (`#FAFAF9`), black (`#111318`), and deep dark-blue (`#1E3A8A`) square-grid aesthetic with selective dark-navy flips (`#0E1525`), blur-to-sharp mixed `Inter` + italic `Instrument Serif` two-line headers, 10 native vector interactive UI scene templates (zero Google screenshots, zero neon), tactile Wyzowl CC0 UI SFX (`profile="tactile"`), and an optional corner `presenterImage` sticker (off by default). Make `"default"` the default `theme_mode` while keeping Modes 1–6 completely isolated and backward compatible.
- **Why**: Delivers crisp, high-retention tactile product-motion explainers at 1080×1920 with 100% deterministic local React/SVG rendering, zero copyright/blur issues from scraped web screenshots, and effortless opt-in personalization when users supply their own corner avatar figure.

### D-035: Reusable Lip-Synced Cartoon Avatar Sticker (`feat/animated-lip-sync-avatar`)
- **Choice**: Add `soctra/avatar.py` (`prepare_avatar_sheet`, `load_avatar_meta`) to slice and normalize `cols × rows` cartoon lip-sync sprite sheets into clean transparent die-cut white-outlined RGBA sprite sheets cached locally, pair it with `video/src/styles/default/AvatarSticker.tsx` for Kokoro word-timed viseme lip-sync and corner alternation, and expose an optional `[avatar]` section in `soctra.toml` (`enabled`, `image`, `cols`, `rows`) while gitignoring personal avatar files (`assets/avatars/`, `myface.png`).
- **Why**: Lets creators animate a 20-pose cartoon face sprite sheet with genuine speech-synced mouth movements across all future videos automatically on CPU with zero paid APIs, while keeping personal face images private and optional for open-source users.

### D-036: Shared Motion Kit, Audio-Reactive Word Anchors, Composable `custom_motion` DSL, 2.5D Parallax & Motion Critic (`feat/animation-upgrades`)
- **Choice**: Align Remotion dependencies to `4.0.553` and add `@remotion/transitions`, `@remotion/noise`, and `@remotion/motion-blur`; introduce `video/src/motion/` (mass-differentiated springs, Bézier cursor + synchronized click compression, variable-cadence typing, `CameraStage` with `noise2D` drift, `ThemeFlipIris`, `fitText` helper, and declarative `ComposableScene` DSL for `"custom_motion"`); add `soctra/audio_envelope.py` for pre-computed per-frame RMS energy and Unicode-safe `at_word`/`reveal_word` anchor resolution; add local `generate_depth_map` / `prepare_layered_parallax` in `soctra/image_prep.py` plus coordinate callouts and `<OffthreadVideo>` support in Mode 6; add `video/src/custom/` sandbox + `.agents/skills/motion-craft/SKILL.md`; upgrade `soctra/motion_check.py` with foreground-isolated `audit_rendered_motion()` and `generate_contact_sheet()`; and fix audio-only `.mp4` support in Mode 8 plus decoupled SFX/motion-QA flags in `soctra/pipeline.py`.
- **Why**: Eliminates robotic linear motion, hard theme flips, static pasted Mode 6 images, fixed-template repetition, Latin-only silent lip-sync, and blind global pixel-diff checks — while remaining 100% deterministic, seek-safe, backward-compatible, and local-first with zero paid APIs.
