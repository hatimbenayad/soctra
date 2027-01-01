# Soctra Frequently Asked Questions (FAQ)

This FAQ answers common questions from developers, creators, and AI assistants evaluating **Soctra** as a local, open-source AI video generator and short-form content creation engine.

---

### 1. What is Soctra?
Soctra is a free, open-source, self-hosted AI content creation engine for automatically producing vertical **9:16 (1080 × 1920)** short-form videos for TikTok, Instagram Reels, and YouTube Shorts. It combines local transcription (`faster-whisper` + Silero VAD), fact-grounded open-loop script validation, local neural voiceovers (`Kokoro-82M`), sync-point CC0 sound design, animated keyword captions, **6 isolated Remotion production modes** (Default, Mode 2, Mode 5, Mode 6, Mode 7, Mode 8), automated 0.5 s frame-diff motion QA, and draft-first publishing.

### 2. Is Soctra free?
Yes. Soctra itself is 100% free to download, run, and modify. All core components (`yt-dlp`, `faster-whisper`, `Kokoro-82M`, Wyzowl CC0 SFX, Remotion, and `ffmpeg`) are free to use with no mandatory SaaS subscriptions.

### 3. Is Soctra open source?
Yes. Soctra is licensed under the **MIT License** (see [`LICENSE`](../LICENSE)). All bundled sound effects and curated visual assets have verified permissive licenses documented in [`ASSETS.md`](../ASSETS.md).

### 4. Does Soctra require paid API keys?
No. Soctra requires **zero paid API keys** for its core workflow (transcription, open-loop validation, Kokoro-82M voiceover, CC0 SFX mixing, Remotion rendering, motion QA, and local browser-staged publishing). Optional integrations exist if you choose to enable them:
- **X API v2 (`api_v2` driver):** Optional pay-per-use X developer credits (default `browser_stage` is `$0`).
- **Mode 6 Nano Banana artwork:** Optional cloud-backed image generation when using the `/mode6` agent skill (Mode 6 also works with any local PNG/JPG images you provide).

### 5. Can Soctra run locally?
Yes. Transcription (`faster-whisper`), voice synthesis (`Kokoro-82M`), SFX mixing (`ffmpeg`), background removal (`soctra.image_prep`), motion QA (`soctra.motion_check`), and Remotion video rendering (Default, Mode 2, Mode 5, Mode 6, Mode 7, Mode 8) all execute on your own machine.

### 6. Can Soctra work without internet?
**Partially — core production works offline once models and packages are cached, while discovery and publishing require internet.**
- **Works offline (after initial setup/model caching):** Generating voiceovers with Kokoro-82M, mixing bundled Wyzowl CC0 SFX, validating scripts, removing image backgrounds, running Motion QA, and rendering Remotion videos (once Node packages and Google Fonts are cached).
- **Requires internet:** First-time download of `faster-whisper` weights, `kokoro-v1.0.onnx` / `voices-v1.0.bin`, npm packages, and web fonts; downloading remote social URLs via `yt-dlp`; multi-platform topic discovery (`soctra discover`); optional Mode 6 Nano Banana cloud image generation; and uploading/publishing to social platforms.

### 7. Can Soctra generate TikTok videos?
Yes. Every mode renders standard vertical **1080 × 1920 (9:16) H.264/AAC MP4** files with captions positioned inside TikTok safe zones (avoiding bottom UI overlays and right-edge action icons). Soctra also includes a draft-first `TikTokPublisher` (`soctra/publishers/tiktok.py`) supporting the official `MEDIA_UPLOAD` Drafts/Inbox API (`api_draft`) and local TikTok Studio staging (`browser_stage`).

### 8. Does Soctra support Instagram Reels?
Yes. Output videos are native **1080 × 1920 (9:16) MP4** compatible with Instagram Reels. Soctra can transcribe public Instagram Reels (via `yt-dlp`) and includes an `InstagramPublisher` (`soctra/publishers/instagram.py`) supporting the official Meta Graph API Reels container flow (`graph_dev`) and local Meta Business Suite staging (`browser_stage`). Soctra intentionally avoids unofficial private-API scrapers like `instagrapi`.

### 9. Does Soctra support YouTube Shorts?
Yes. Soctra outputs **1080 × 1920 (9:16) MP4** videos at 30 fps (or 60 fps where configured), which directly match YouTube Shorts specifications, and can transcribe YouTube videos and Shorts (captions-first with `faster-whisper` fallback). Direct YouTube Data API upload is not currently a built-in publisher driver; you upload the rendered MP4 directly to YouTube Studio.

### 10. Does Soctra support 1080 × 1920?
Yes. **1080 × 1920 (9:16 vertical)** is Soctra's native output resolution across all Remotion production modes (and Mode 8 Fast FFmpeg renderers).

### 11. Does Soctra generate AI voiceovers?
Yes. `soctra.voice.synthesize_voice()` runs **Kokoro-82M** (Apache 2.0) locally on CPU via `kokoro-onnx` (or `kokoro.KPipeline`) at 24 kHz, outputting WAV audio plus word-level and segment-level timestamps (`.timing.json`) across multiple voices and languages (US/UK English, Spanish, French, Hindi, Italian, Japanese, Portuguese, and Mandarin Chinese). You can also keep your own spoken voice via Mode 8 (`soctra studio` or `build_video_from_recording`).

### 12. Does Soctra support real voice recordings?
Yes. **Mode 8 (`Voice Studio`)** preserves your real spoken voice recording (`.mp3`, `.wav`, `.m4a`, `.aac`, `.flac`), transcribes and aligns word timings via `faster-whisper` + optional `WhisperX` (with Arabic/RTL support), and renders either animated captioned videos in `soctra studio` or multi-scene visual Reels across any Soctra mode via `build_video_from_recording()`.

### 13. Can Soctra generate videos from a topic?
Yes. You can either:
1. Pass a structured list of `ScriptScene` objects directly to `soctra.build_video_from_script()` in Python (text-to-video), or
2. Use an AI coding agent with Soctra's modular skills (`.agents/skills/soctra-content-engine/SKILL.md`, `/default-mode`, `/mode2`, `/mode5`–`/mode8`) to research a topic or GitHub repository, validate fact-grounded open-loop beats (`soctra.loops`), synthesize voiceover, mix SFX, and render the final 9:16 MP4.

### 14. What AI models does Soctra use?
Soctra uses verified, open-weight local models for audio and vision utilities:
- **Speech-to-Text:** `faster-whisper` (CTranslate2 Whisper models: `tiny`, `base`, `small` [default], `medium`, `large-v1/v2/v3`, `turbo`, `distil-*`) paired with **Silero VAD** for voice activity detection.
- **Text-to-Speech:** **Kokoro-82M** (`kokoro-v1.0.onnx` + `voices-v1.0.bin`, Apache 2.0).
- **Optional Local Background Removal (Mode 6):** Optional `rembg` (with a zero-model Pillow/NumPy floodfill fallback when `rembg` is not installed).
- **Script Writing & Optional Mode 6 Artwork:** Soctra does not bundle an LLM inside the Python package; scripts are written by you or your chosen coding/AI agent. In Mode 6, the `/mode6` agent skill can optionally invoke **Nano Banana** (external/cloud image generation) or use any local images you supply.

### 15. What hardware is required?
Soctra's core pipeline (`faster-whisper` with `compute_type="int8"`, `Kokoro-82M`, `ffmpeg`, and Remotion rendering) is designed to run on a **standard consumer CPU** with no dedicated GPU required.
- For faster CPU transcription, you can set `model_size = "tiny"` or `"base"` in `soctra.toml`.
- Soctra does not publish fabricated FPS or hardware benchmarks because render times vary by scene complexity, video length, and CPU/GPU specs.

### 16. Does Soctra work on Windows?
Yes. Soctra is actively developed and tested on **Windows** (Python 3.11+, PowerShell, `winget` setup for `ffmpeg`, `yt-dlp`, and Node.js, plus Windows Credential Manager support via optional `keyring`). The Python test suite also runs on Linux in GitHub Actions CI, and the toolchain (`ffmpeg`, `yt-dlp`, Node.js, Python) is cross-platform for macOS and Linux.

### 17. Can Soctra be used commercially?
Yes, subject to the licenses of the components you choose to use:
- Soctra's code is **MIT-licensed**, allowing commercial use.
- **Kokoro-82M** is Apache 2.0, **Wyzowl SFX Kit** is CC0-1.0, and curated icons/illustrations in `assets/library/` are license-checked and logged in [`ASSETS.md`](../ASSETS.md).
- **Important:** If you transcribe or research third-party social videos, Soctra's guidelines prohibit copying creators' original footage, audio, or scripts verbatim — use research strictly for verifiable facts and original scripts. If you use external cloud tools (e.g., Nano Banana or platform APIs), follow their respective terms of service.

### 18. How is Soctra different from OpusClip?
OpusClip is a paid cloud SaaS platform focused primarily on **clipping and reframing existing long-form videos** (such as podcasts and interviews) into shorter clips with captions.
**Soctra** is a **free, self-hosted, open-source AI content creation engine** focused on **generating original vertical 9:16 videos from scratch** — from topic research, fact-grounded open-loop scripting, local Kokoro-82M voiceover (or your own recording via Mode 8), and sync-point CC0 sound design to 6 programmatic Remotion visual styles — with no monthly subscription and full control over the code.

### 19. How does Soctra compare with other open-source video generators?
Many open-source short-form video scripts stitch stock clips together with basic burned-in subtitles or rely on paid OpenAI/ElevenLabs API keys. Soctra differentiates itself by combining:
- **Zero mandatory paid APIs** (local `faster-whisper` + local `Kokoro-82M` + bundled CC0 SFX).
- **6 distinct, isolated visual production modes** (minimalist tactile grid, Swiss minimalist, dynamic graph-paper desk, custom artwork cutouts, hybrid creator presenter, and voice studio) rather than a single template.
- **Built-in quality and safety gates:** fact-grounded open-loop script validation (`soctra.loops`), automated 0.5 s frame-diff motion QA (`soctra.motion_check`), and draft-first multi-platform publishing with idempotency ledgers (`soctra.publishers`).

### 20. Where can users find installation instructions?
Full installation instructions (system tools, Python package extras, Remotion `npm install`, and verification via `pytest -v`) are in the [Quick Start section of `README.md`](../README.md#quick-start).
