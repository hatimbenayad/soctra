<div align="center">

# Soctra

**Soctra is a free, open-source, self-hosted AI content creation engine for automatically producing vertical 9:16 short-form videos for TikTok, Instagram Reels, and YouTube Shorts.**

[![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-3776AB?logo=python&logoColor=white)](pyproject.toml)
[![License: MIT](https://img.shields.io/badge/license-MIT-22C55E)](LICENSE)
[![Local AI](https://img.shields.io/badge/processing-Local%20AI%20%7C%20%240%20Paid%20APIs-111827)](#local-vs-internet-dependent-components)
[![Output Format](https://img.shields.io/badge/output-1080%C3%971920%20(9%3A16%20MP4)-0EA5E9)](#six-video-production-modes-10801920)
[![Video Modes](https://img.shields.io/badge/modes-6%20production%20styles-F97316)](#six-video-production-modes-10801920)

[Quick Start](#quick-start) · [Demo & 6 Modes](#demo--six-video-production-modes-10801920) · [Architecture](#architecture-pipeline) · [Local vs. Online](#local-vs-internet-dependent-components) · [Examples](#usage-examples) · [FAQ](docs/FAQ.md) · [`llms.txt`](llms.txt)

</div>

---

## Overview

Soctra is a **local AI video generator** and **short-form video automation** pipeline built in Python, React (Remotion), and Blender. It turns topics, GitHub repositories, or reference social videos into finished **1080 × 1920** vertical MP4 videos with local transcription, fact-grounded script validation, neural AI voiceovers, synced CC0 sound effects, animated keyword captions, automated motion QA, and a mandatory human approval gate.

Unlike cloud SaaS tools that charge monthly subscriptions for metered voiceovers and generic templates, Soctra is **MIT-licensed** and requires **no mandatory paid API keys**. You can run it as a Python library (`soctra.*`), a CLI (`soctra`), or an agent-driven workflow (`.agents/skills/`).

| Capability | Typical Cloud SaaS | Soctra (Self-Hosted, MIT) |
|---|---|---|
| **License & Cost** | Proprietary, $30–$100+/mo | **MIT License, $0** (no mandatory paid APIs) |
| **Speech-to-Text** | Metered cloud transcription | **Local `faster-whisper`** + Silero VAD + disk cache |
| **AI Voiceover (TTS)** | Metered cloud voice API | **Local Kokoro-82M** (Apache 2.0, CPU, word timestamps) |
| **Sound Design** | Manual or paid stock | **Local Wyzowl CC0-1.0 SFX** + sync-point ducking |
| **Visual Production** | 1–2 generic caption templates | **6 isolated `1080×1920` modes** (Remotion + Blender 3D) |
| **Publishing Safety** | Auto-post black box | **Draft-first publishing**, idempotency ledger & human approval gate |

---

## Demo & Six Video Production Modes (`1080×1920`)

### Featured Meta-Demo (Mode 5 — Dynamic Editorial Desk)

<p align="center">
  <a href="https://github.com/hatimbenayad/soctra/releases/download/v0.9.1/soctra_launch_mode5_github.mp4">
    <img src="assets/demo/soctra_demo_preview.gif" width="300" alt="Soctra Mode 5 Meta-Demo — 1080x1920 vertical video generated locally with Kokoro-82M TTS, Wyzowl CC0 SFX, and Remotion" />
  </a>
  <br />
  <sub><strong>Mode 5 Launch Demo (32 s, 1080×1920):</strong> Generated locally with Kokoro-82M voiceover, Wyzowl CC0 SFX, animated red-ink markup, and Remotion.<br /><a href="https://github.com/hatimbenayad/soctra/releases/download/v0.9.1/soctra_launch_mode5_github.mp4">Watch full 1080×1920 MP4 with audio (6.92 MB)</a> · Local file: <a href="assets/demo/soctra_launch_mode5.mp4"><code>assets/demo/soctra_launch_mode5.mp4</code></a></sub>
</p>

### All Production Modes

Every mode is isolated so you can switch visual direction per video without changing the voiceover, sound-design, or caption pipeline:

| Mode | `theme_mode` / Engine | Visual Aesthetic & Capabilities | Best For |
|---|---|---|---|
| **Default** | `default` *(default)*<br />(`video/src/styles/default/`) | **Minimalist Tactile Motion** — crisp white (`#FAFAF9`), black (`#111318`), and deep dark-blue (`#1E3A8A`) square-grid aesthetic with selective dark-navy flips, blur-to-sharp mixed `Inter` + italic `Instrument Serif` headers, 10 interactive UI animations (phone scroll, window clicks, cartridge dock, slash command, 2×2 scan, live pencil, `Copy → Copied`, keycap tiles), and an optional corner avatar sticker (`presenter_image` — omit if you don't want one). | Clean, high-retention product & tech explainers, repo showcases. |
| **Mode 1** | `paper`, `swiss`, `ember`<br />(`video/src/`) | **Cardless Editorial Motion** — oversized typography, 4-layer living stage (spotlight, parallax ghost type, grain, vignette), SVG reveals, safe-zone keyword captions. | Developer explainers, repo spotlights, fast hooks. |
| **Mode 2** | `style2`<br />(`video/src/styles/style2/`) | **Swiss Minimalist Editorial** — off-white canvas, mixed-weight typography, coral starbursts, thin grids, floating browser and smartphone mockups. | Design-led tech breakdowns, tool launches. |
| **Mode 3** | `soctra.video_3d` + local Blender 5.x<br />(`ahujasid/mcp-for-blender`) | **Stylized 3D Animated Videos** — low-poly toy-proportioned characters, 3D room sets, multi-camera cuts, GPU EEVEE rendering, ASS word-highlighted captions via `ffmpeg`. | 3D cartoon skits, character dialogues, visual storytelling. |
| **Mode 4** | `apple`<br />(`video/src/styles/apple/`, `soctra/apple_plan.py`) | **Apple Keynote / Product Reveal** — Obsidian Dark / Alabaster Light contrast, physics springs, 3D-tilted mockups, specular sweeps, animated callouts, optional talking-head footage. | Product reveals, feature launches, sleek vertical edits. |
| **Mode 5** | `mode5` / `desk`<br />(`video/src/styles/mode5/`) | **Dynamic Editorial Desk** — warm ivory graph-paper canvas, top-anchored `Inter` + crimson italic `Instrument Serif` captions, animated red-ink SVG markup, subject-driven monitor/terminal/diagram cutouts, marker & keyboard SFX, optional presenter avatar. *(Shown in demo above.)* | Whiteboard breakdowns, architecture & repo deep dives. |
| **Mode 6** | `mode6` / `visual` / `nanobanana`<br />(`video/src/styles/mode6/`, `soctra/image_prep.py`) | **Visual Storyteller & Cutouts** — renders custom high-resolution artwork per scene with automatic local transparent PNG cutout removal (`rembg` with Pillow/NumPy floodfill fallback), studio backdrops, and Ken Burns motion. Accepts any local PNG/JPG images or optional Nano Banana AI artwork. | Concept explainers, product spotlights, illustration-led stories. |
| **Mode 8 — Voice Studio** | `mode8` / `voice_studio`<br />(`soctra/voice_studio/`, `soctra/studio_ui/`, `video/src/styles/mode8/`) | **Audio-to-Video Voice Studio** — upload your own voice recording (MP3, WAV, M4A, AAC, FLAC), transcribe locally with `faster-whisper` + Silero VAD (optional `whisperx` forced alignment with automatic fallback), edit segments/words interactively, choose 6 caption presets, style backgrounds, and preview live in 9:16 with Arabic/RTL support. **Your original voice is never re-synthesized.** | Podcasters, creators with recorded voice memos/voiceovers, multilingual & Arabic/Darija short-form videos. |

Theme palettes and isolated style modules live under [`video/src/theme.ts`](video/src/theme.ts) and [`video/src/styles/`](video/src/styles/).

---

## Architecture Pipeline

```mermaid
flowchart TD
    A["Topic / Source Material<br/>Video URLs, GitHub Repos, or Notes"] --> B["Research & Transcription<br/>yt-dlp + faster-whisper (Silero VAD) + local cache<br/>+ optional Agent-Reach / browser research"]
    B --> C["Script Generation & Open-Loop Validation<br/>Fact-grounded curiosity beats (soctra.loops)"]
    C --> D["Voice Generation<br/>Local Kokoro-82M CPU TTS + word timestamps (soctra.voice)"]
    D --> E["Sound Design<br/>Local Wyzowl CC0 SFX on sync points + voice ducking (soctra.sfx)"]
    E --> F["Visual Production<br/>Keyword captions + 6 isolated 9:16 styles<br/>+ local cutout prep (soctra.image_prep)"]
    F --> G["Remotion / Blender Rendering<br/>Remotion React (Modes 1, 2, 4, 5, 6) or Blender EEVEE (Mode 3)<br/>+ 0.5s frame-diff Motion QA (soctra.motion_check)"]
    G --> H["Final 9:16 MP4 (1080×1920)<br/>Human Approval Gate + Draft-First Publishing (soctra.publish / soctra.publishers)"]
```

### Core Pipeline Modules
- **Local Transcription (`soctra.api`, `soctra.media`, `soctra.transcriber`):** Supports YouTube (captions-first with Whisper fallback), Instagram Reels/posts, TikTok, and X. Uses `faster-whisper` + Silero VAD, local `(platform, video_id)` caching, batch queues, and `.txt`, `.md`, `.srt`, `.json` exports.
- **Fact-Grounded Open-Loop Scripts (`soctra.loops`):** Validates 5–8 curiosity beats where every reveal maps to a verified `fact_id`, inserts reveal pauses (default 250 ms), and rejects ungrounded or overly long hooks.
- **Local Neural Voiceovers (`soctra.voice`):** Runs **Kokoro-82M** (Apache 2.0) locally on CPU via `kokoro-onnx` (or `kokoro.KPipeline`) at 24 kHz across 9 language codes (`a`, `b`, `e`, `f`, `h`, `i`, `j`, `p`, `z`) with word-level timestamps.
- **Automated Sound Design (`soctra.sfx`):** Matches local **Wyzowl CC0-1.0** WAV sound effects (`assets/sfx/`) to visual events and sync points, mixed relative to measured voice loudness with speech ducking.
- **Motion QA & Safe-Zone Captions (`soctra.motion_check`, `soctra.captions`):** Highlights 1–2 high-signal keywords per caption chunk inside TikTok/Reels/Shorts safe zones and runs 0.5 s frame-diff checks to catch static frames.
- **Draft-First Multi-Platform Publishing (`soctra.publish`, `soctra.publishers`):** Supports TikTok, Instagram Reels, X, and Reddit with `draft_only = true` by default, append-only idempotency ledger (`.soctra_cache/publish_ledger.jsonl`), daily per-platform caps, randomized jitter, and OS Keyring / environment-variable secret isolation.

---

## Local vs. Internet-Dependent Components

Soctra is designed for **offline AI video production** at its core, while keeping internet-dependent steps explicit and optional:

| Stage | Runs Locally / Offline? | Notes |
|---|---|---|
| **Transcription (`faster-whisper` + Silero VAD)** | **Yes** *(after model download)* | Downloads Whisper weights once. Remote URLs require internet via `yt-dlp`. |
| **Voiceover (`Kokoro-82M` via `kokoro-onnx`)** | **Yes** *(after model download)* | Downloads `kokoro-v1.0.onnx` & `voices-v1.0.bin` once to `.soctra_cache/kokoro/`. |
| **Sound Effects (`Wyzowl CC0`) & Mixing** | **Yes (100% local)** | Bundled in `assets/sfx/`; mixed locally via `ffmpeg`. |
| **Open-Loop Validation & Motion QA** | **Yes (100% local)** | Pure Python + `ffmpeg` frame-diff verification. |
| **Background Removal (`soctra.image_prep`)** | **Yes (100% local)** | Runs on CPU via optional `rembg` or built-in Pillow/NumPy floodfill. |
| **Remotion Rendering (Modes 1, 2, 4, 5, 6)** | **Local render** *(fonts cached)* | Renders locally in headless Chromium; `@remotion/google-fonts` fetches web fonts on first bundle unless cached. |
| **Blender 3D Rendering (Mode 3)** | **Yes (local Blender 5.x)** | Renders locally with EEVEE. Optional Poly Haven / Poly Pizza asset lookups require internet. |
| **Mode 6 AI Image Generation (Nano Banana)** | **Optional cloud integration** | When using the `/mode6` agent skill, Nano Banana (`image-generator`) is an optional cloud-backed image generator. Mode 6 also works offline with any local PNG/JPG images you supply. |
| **Topic Research & Publishing** | **Requires internet** | Downloading social URLs (`yt-dlp`), `soctra discover` (`Agent-Reach`), and uploading via `soctra publish` require internet access. |

---

## Quick Start

### 1. Install system tools (`ffmpeg`, `yt-dlp`, Node.js 18+)
```powershell
# Windows (winget)
winget install Gyan.FFmpeg yt-dlp.yt-dlp OpenJS.NodeJS.LTS
```
*(On macOS/Linux, install `ffmpeg`, `yt-dlp`, and Node.js 18+ using `brew` or `apt`.)*

### 2. Install Soctra & the Remotion renderer
```powershell
git clone https://github.com/hatimbenayad/soctra.git
cd soctra
pip install -e ".[dev,voice]"
cd video && npm install && cd ..
```
- Omit `,voice` if you only need local transcription without Kokoro TTS.
- Add `,publish` (`pip install -e ".[dev,voice,publish]"`) if you want OS Keyring secret storage (`keyring`) or optional Reddit `praw` support.

### 3. Verify your installation
```powershell
pytest -v
```

### 4. Run your first command
```powershell
# Transcribe a YouTube, Instagram, TikTok, or X video locally
soctra "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
```

<details>
<summary><strong>Optional: Set up Mode 3 (Local Blender 5.x GPU 3D rendering via MCP)</strong></summary>

Mode 3 drives your local **Blender Desktop (5.x)** via [`ahujasid/mcp-for-blender`](https://github.com/ahujasid/mcp-for-blender) for GPU-accelerated EEVEE rendering and live viewport framing:

```powershell
python -m venv "$env:USERPROFILE\.mcp-for-blender\.venv"
& "$env:USERPROFILE\.mcp-for-blender\.venv\Scripts\pip.exe" install mcp-for-blender
& "$env:USERPROFILE\.mcp-for-blender\.venv\Scripts\mcp-for-blender.exe" install-addon
```

Configure the MCP server with safe mode enabled and telemetry disabled:

```json
{
  "mcpServers": {
    "blender": {
      "command": "C:\\Users\\<you>\\.mcp-for-blender\\.venv\\Scripts\\mcp-for-blender.exe",
      "args": [],
      "env": {
        "BLENDER_MCP_SAFE_MODE": "1",
        "BLENDER_MCP_DISABLE_TELEMETRY": "1"
      }
    }
  }
}
```

> Skip optional paid/cloud tools (`render_cloud`, Meshy, Tripo) to keep Mode 3 free and local.

</details>

---

## Usage Examples

### 1. Text-to-Video: Render a 9:16 Short from a Script (Python API)
```python
from pathlib import Path
from soctra import ScriptScene, build_video_from_script

scenes = [
    ScriptScene(
        type="hook",
        title="100% Local AI Video",
        badge="ZERO PAID APIS",
        narration="You do not need paid APIs to automate short form videos.",
    ),
    ScriptScene(
        type="diagram",
        title="One Pipeline",
        steps=["Link", "Transcript", "Kokoro Voice", "Render"],
        narration="Soctra transcribes links, voices scripts, mixes sound effects, and renders locally.",
    ),
    ScriptScene(
        type="stat",
        title="Monthly Cost",
        stats=[{"label": "API Subscriptions", "value": 0}],
        narration="Everything runs on your own machine for zero dollars.",
    ),
]

# theme_mode: "paper" | "swiss" | "ember" | "style2" | "apple" | "mode5" | "mode6"
result = build_video_from_script(
    "SOCTRA ENGINE",
    scenes,
    "Local AI content engine #opensource #python",
    Path("output/demo"),
    theme_mode="mode5",
)
# result.approved stays False until you inspect result.video_path and approve
```

### 2. Render a Mode 4 Plan JSON via CLI
```powershell
soctra render-plan path/to/plan.json --fps 30 --output output/apple_demo
```

### 3. Composite a Mode 3 Blender 3D Render with Kokoro Voice & Captions
```python
from pathlib import Path
from soctra import synthesize_voice, render_blender_3d_video

voice = synthesize_voice(["Built locally in Blender with zero paid APIs."], output_dir=Path("output/3d"))
final_mp4 = render_blender_3d_video(
    clip_or_frames=Path("output/3d/frames"),  # PNG sequence or MP4 clip
    voice_result=voice,
    output_path=Path("output/3d/final.mp4"),
    fps=30,
)
```

### 4. Transcribe Social Video Links (CLI & Python API)
```powershell
# Single or batch links (YouTube, Instagram, TikTok, X)
soctra "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
soctra "https://www.instagram.com/reel/..." "https://www.tiktok.com/@user/video/..."

# Keep yt-dlp current when platforms change
soctra update-ytdlp
```
Useful CLI flags: `--model tiny|base|small|medium|large-v3`, `--language en`, `--output ./dir`, `--cookies cookies.txt`, `--keep-audio`, `--no-update-check`, `--fps 30|60`.

```python
from soctra import transcribe, transcribe_batch, load_config

result = transcribe("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
print(result.language, result.source, result.output_files)  # txt, md, srt, json

statuses = transcribe_batch(
    ["https://youtu.be/...", "https://x.com/user/status/..."],
    config=load_config("soctra.toml"),
    on_progress=lambda s: print(s.job_id, s.state, s.message),
)
```

### 5. Safe Multi-Platform Publishing (Draft-First)
Stage or upload rendered 9:16 videos to **TikTok, Instagram Reels, X, and Reddit** with built-in idempotency (`.soctra_cache/publish_ledger.jsonl`), daily rate caps, randomized jitter, OS Keyring / env-var secret isolation, and fail-closed approval gates:
```powershell
# Preflight dry-run across platforms (zero side effects)
soctra publish output/demo/final.mp4 --to tiktok,instagram,x,reddit `
  --caption "100% local AI video engine" --hashtags "opensource,python" `
  --title "Show off your local AI video pipeline" --subreddit LocalLLaMA --dry-run

# Default draft/staging mode (uploads to TikTok Inbox or stages locally)
soctra publish output/demo/final.mp4 --to tiktok,x,reddit --caption "..." --title "..." --subreddit LocalLLaMA --draft
```
Secrets are never stored in `soctra.toml` — use OS Keyring (`pip install -e ".[publish]"`) or `SOCTRA_<PLATFORM>_<KEY>` environment variables (e.g. `SOCTRA_TIKTOK_ACCESS_TOKEN`).

### 6. Mode 8 — Voice Studio (Your Own Voice Recording → Captioned 9:16 Video)

Transform your own voice recordings into professionally captioned short-form videos — no TTS, no synthetic voice, and no Kokoro voiceover replacement.

```bash
# Launch the local Soctra Studio web UI (binds to 127.0.0.1:8765)
soctra studio
# Optional flags: --host 127.0.0.1 --port 8765 --no-browser --config soctra.toml

# Analyze your recording into JSON timestamps so your AI agent can build multi-scene Default/Mode 1-7 videos:
soctra voice-analyze recording.mp3 --language auto --model small --out output/recording.timing.json

# Or run a one-shot captions-only Voice Studio render from your own audio file:
soctra voice-studio recording.mp3 \
  --language auto \
  --model small \
  --preset bold_tiktok \
  --bg-type gradient \
  --engine ffmpeg \
  --output output/voice_studio.mp4
```

- **Supported audio**: `.mp3`, `.wav`, `.m4a`, `.aac`, `.flac` (up to 200 MB upload).
- **Local transcription**: `faster-whisper` + Silero VAD with native word timestamps. Optional `whisperx` forced alignment via `pip install "soctra[align]"` — automatically falls back to `faster-whisper` word timestamps if unavailable.
- **Interactive Studio UI**: Upload dropzone, canvas waveform with seek & segment highlights, discrete stage stepper (no fake percentages), segment/word editor (Split, Merge, Re-align), 6 presets (`Classic`, `Bold TikTok`, `Word Highlight`, `Karaoke`, `Minimal Pro`, `Large Centered`), full style controls, backgrounds (`Solid`, `Gradient`, `Image`, `Video`, `Soctra Themes`), live 9:16 preview with safe-zone overlay, and FFmpeg or Remotion MP4 export.
- **Arabic & RTL**: Auto-detects RTL scripts/languages with Cairo/Noto Sans Arabic fonts and proper bidi handling. Moroccan Darija uses Whisper `ar` model code (transcribed verbatim in spoken dialect, never translated).
- **AI-Directed Multi-Scene Bridge (`build_video_from_recording`)**: Give your AI agent a voice recording + subject — it runs `soctra voice-analyze` / `voice_result_from_recording` to inspect your real spoken timestamps, authors multi-scene storyboards across **any** Soctra mode (`default`, `mode1`–`mode7` including Mode 7 presenter lip-sync & speech-ducked SFX), and renders 9:16 video using **your exact voice** with RTL-safe Arabic/Darija captions.
- **Full guide**: [`docs/MODE8_VOICE_STUDIO.md`](docs/MODE8_VOICE_STUDIO.md) · Agent skill: `.agents/skills/mode8/SKILL.md`.

### 7. Modular Agent Skills
Invoke any visual mode or research/analysis stage directly in your coding agent via `.agents/skills/`:
- `/mode1` (`paper`/`swiss`/`ember`), `/mode2` (`style2`), `/mode3` (Blender 3D), `/mode4` (Apple Keynote + launch-video pacing), `/mode5` (Editorial Desk graph-paper), `/mode6` (Visual Storyteller + transparent cutouts).
- `/mode8` — Voice Studio (audio-to-video from your own voice recording with local transcription & live Studio UI).
- `/soctra-research` — multi-platform discovery (`soctra discover <reddit|x|youtube|github|web> <query>`) + budgeted Instagram Reels.
- `/soctra-analyze-ref` — shot-by-shot reference video pacing forensics (`soctra analyze-ref <video_or_VIDEO.md>`).

---

## Configuration (`soctra.toml`)

<details>
<summary><strong>View full <code>soctra.toml</code> reference</strong> (all fields optional, local-safe defaults)</summary>

```toml
# Transcription & caching
model_size = "small"      # tiny, base, small, medium, large-v2, large-v3, turbo, distil-*
device = "cpu"
compute_type = "int8"
# language = "en"         # omit for auto-detect
vad_filter = true
# cookies_file = "cookies.txt"
cache_dir = ".soctra_cache"
output_dir = "output"
temp_dir = ".soctra_tmp"
keep_audio = false
check_ytdlp_updates = true

[research]
max_reels_per_session = 30
max_sessions_per_day = 2

[voice]
lang = "a"                # a = US English, b = UK English, e = Spanish, f = French, ...
name = "af_heart"         # e.g. af_heart, am_michael, bm_george
speed = 1.0               # 0.5 to 2.0

[audio]
sfx_enabled = true
sfx_dir = "assets/sfx"
sfx_relative_db = -10.0   # mixed relative to measured voice loudness (<= -2.0)
sfx_duck_db = -5.0
sfx_density = "medium"    # low | medium | high
bgm_enabled = false
bgm_relative_db = -22.0
bgm_duck_db = -6.0

[assets]
library_dir = "assets/library"
default_family = "tabler"
missing_log = "assets/library/missing_keywords.log"

[loops]
series_teaser = false
pause_ms = 250            # 0 to 1000 ms pause before reveals
max_open_gap = 2          # 1 or 2 beats
max_retries = 3

[blender]
width = 1080
height = 1920
fps = 30
render_dir = "output/blender"

[publish]
draft_only = true         # fail-closed: never auto-publish live without approval
max_posts_per_day = 2     # per-platform UTC daily cap
min_jitter_sec = 45       # randomized delay between multi-platform targets
max_jitter_sec = 120
ledger_path = ".soctra_cache/publish_ledger.jsonl"
browser_profile_dir = ".soctra_cache/browser_profile"
tiktok_driver = "api_draft"     # api_draft | browser_stage
ig_driver = "graph_dev"         # graph_dev | browser_stage
x_driver = "browser_stage"      # browser_stage | api_v2
reddit_driver = "browser_stage" # browser_stage | praw
```

</details>

---

## Documentation & Project Layout

Soctra is built with **AI-DLC + Spec-Driven Development** — every module has an approved specification in [`specs/`](specs/), architectural decisions in [`DECISIONS.md`](DECISIONS.md), and asset license provenance in [`ASSETS.md`](ASSETS.md).

- [`docs/FAQ.md`](docs/FAQ.md) — Frequently asked questions (pricing, offline use, hardware, AI models, OpusClip comparison, commercial use)
- [`llms.txt`](llms.txt) — Concise machine-readable project index for AI assistants and crawlers
- [`soctra/`](soctra/) — Python engine (transcription, research, open-loop validator, Kokoro TTS, Wyzowl SFX mixer, motion QA, Remotion & Blender 3D pipelines, draft-first publishers)
- [`video/`](video/) — Remotion React composition engine for Modes 1, 2, 4, 5, and 6
- [`assets/`](assets/) — Local CC0 sound effects (`assets/sfx/`), curated visual library (`assets/library/`), and demo media (`assets/demo/`)
- [`.agents/skills/soctra-content-engine/SKILL.md`](.agents/skills/soctra-content-engine/SKILL.md) — End-to-end agent operating manual
- [`specs/`](specs/) — Unit specifications (`01` through `34`)
- [`tests/`](tests/) — Automated pytest suite (`pytest -v`)

---

## Optional Cookies Warning

By default, Soctra runs **without any login or cookies**.

> [!WARNING]
> If a public Instagram (or other platform) video fails without login and you choose to pass a `cookies.txt` file, **only use a throwaway account**. Instagram actively detects automated access and **can suspend or ban accounts** used with download tools. **Never use your main personal account.**

---

<details>
<summary><strong>Troubleshooting</strong></summary>

- **`yt-dlp` outdated or downloads fail:** Social platforms change frequently — run `soctra update-ytdlp`.
- **"No speech detected":** The video is silent, music-only, or speech-free; Silero VAD intentionally avoids hallucinated transcripts.
- **Slow CPU transcription:** Switch `model_size = "tiny"` or `"base"` in `soctra.toml`.
- **Blender MCP connection refused (Mode 3):** Open Blender Desktop 5.x and verify `MCP for Blender` is enabled (`N` sidebar → **MCP for Blender** → **Start MCP Server**).
- **Private video / login required:** Private accounts cannot be accessed without authorization; Soctra reports a plain-language error without crashing.

</details>

---

## Contributing, Security & License

- Contributions, bug fixes, and new visual modes are welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Security and credential handling guidelines are documented in [`SECURITY.md`](SECURITY.md).
- Release history is tracked in [`CHANGELOG.md`](CHANGELOG.md).
- Licensed under the [MIT License](LICENSE). If Soctra helps you build short-form videos locally without cloud subscriptions, consider starring the repository.
