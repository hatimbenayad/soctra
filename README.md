<div align="center">

# Soctra

**100% free, local-only AI content engine for vertical (`9:16`) short-form videos.**
Transcribe social videos → write fact-grounded open-loop scripts → voice locally with Kokoro-82M → mix CC0 SFX → render across **6 distinct 2D, 3D & visual modes**.

[![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-3776AB?logo=python&logoColor=white)](pyproject.toml)
[![License: MIT](https://img.shields.io/badge/license-MIT-22C55E)](LICENSE)
[![Zero Paid APIs](https://img.shields.io/badge/APIs-0%20Paid%20%7C%20100%25%20Local-111827)](#why-soctra)
[![Video Modes](https://img.shields.io/badge/modes-6%20styles%20(1080%C3%971920)-F97316)](#six-video-production-modes-10801920)

[Quick Start](#quick-start) · [6 Video Modes](#six-video-production-modes-10801920) · [Pipeline](#how-the-pipeline-works) · [Examples](#usage-examples) · [Configuration](#configuration-soctratoml)

</div>

---

<p align="center">
  <a href="https://github.com/hatimbenayad/soctra/releases/download/v0.9.1/soctra_launch_mode5_github.mp4">
    <img src="assets/demo/soctra_demo_preview.gif" width="300" alt="Soctra Mode 5 Meta-Demo — rendered 100% locally with zero paid APIs" />
  </a>
  <br />
  <sub><strong>Meta-Demo (Mode 5):</strong> This 32s vertical reel rendered 100% locally with zero paid APIs — Kokoro TTS, Wyzowl CC0 SFX, and Remotion.<br /><a href="https://github.com/hatimbenayad/soctra/releases/download/v0.9.1/soctra_launch_mode5_github.mp4">Watch full 1080×1920 MP4 with audio (6.92 MB)</a> · Local copy: <code>assets/demo/soctra_launch_mode5.mp4</code></sub>
</p>

---

## Why Soctra?

Most short-form AI video tools lock you into monthly subscriptions, cloud render queues, and generic slideshow templates. **Soctra runs completely on your own machine with open-source tools and zero API bills:**

| Capability | Typical Cloud SaaS | Soctra |
|---|---|---|
| **Monthly cost** | $30–$100+/mo | **$0** (100% local, zero paid APIs) |
| **Voiceover** | Metered cloud TTS | **Kokoro-82M** (Apache 2.0, CPU, word-level timestamps) |
| **Transcription** | Paid API per minute | **`faster-whisper`** + Silero VAD + smart local cache |
| **Sound design** | Manual or paid stock | **Wyzowl CC0 SFX** auto-synced + voiceover ducking |
| **Visual styles** | 1 generic template | **6 isolated `1080×1920` modes** (Remotion + Blender 3D) |
| **Control & safety** | Auto-spam black box | **Fact-grounded loops**, motion QA & human approval gate |

Works as an autonomous coding-agent workflow (`.agents/skills/soctra-content-engine/SKILL.md`), an importable Python library (`soctra.*`), or a CLI (`soctra`).

---

## Quick Start

### 1. Install system tools (`ffmpeg`, `yt-dlp`, Node.js 18+)
```powershell
# Windows (winget)
winget install Gyan.FFmpeg yt-dlp.yt-dlp OpenJS.NodeJS.LTS
```
*(On macOS/Linux, install `ffmpeg`, `yt-dlp`, and Node.js 18+ with `brew` or `apt`.)*

### 2. Install Soctra & the Remotion renderer
```powershell
pip install -e ".[dev,voice]"
cd video && npm install && cd ..
```
*(Omit `,voice` if you only want transcription without local Kokoro TTS.)*

### 3. Run your first command
```powershell
# Transcribe a YouTube, Instagram, TikTok, or X video locally
soctra "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
```

<details>
<summary><strong>Optional: Set up Mode 3 (Blender 5.x GPU 3D rendering via MCP)</strong></summary>

Mode 3 controls your local **Blender Desktop (5.x)** via [`ahujasid/mcp-for-blender`](https://github.com/ahujasid/mcp-for-blender) for GPU-accelerated EEVEE rendering, live viewport framing, and free Poly Haven / Poly Pizza assets:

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

> Ignore optional paid/cloud generation tools (`render_cloud`, Meshy, Tripo, etc.) to keep the pipeline 100% free and local.

</details>

---

## Six Video Production Modes (`1080×1920`)

Every visual style is isolated so you can switch aesthetics per video without touching the voice, SFX, or caption engines:

| Mode | `theme_mode` / Module | Visual Style | Best For |
|---|---|---|---|
| **Mode 1** | `paper` *(default)*, `swiss`, `ember` (`video/src/`) | **Cardless Editorial Motion** — oversized typography, 4-layer living stage (spotlight, parallax ghost type, grain, vignette), SVG reveals, keyword captions. | Fast developer explainers, repo spotlights, punchy hooks. |
| **Mode 2** | `style2` (`video/src/styles/style2/`) | **Swiss Minimalist Editorial** — off-white canvas, mixed-weight typography, coral starbursts, thin grids, floating browser & phone mockups. | Design-led explainers, tool launches, clean tech breakdowns. |
| **Mode 3** | `soctra.video_3d` + Blender 5.3 (`ahujasid/mcp-for-blender`) | **Stylized 3D Animated Videos** — toy-proportioned 3D characters, cozy room sets, live in-scene UI screens, multi-camera cuts, GPU EEVEE rendering, lip-sync & captions. | Viral 3D cartoon skits, character dialogues, visual storytelling. |
| **Mode 4** | `apple` (`video/src/styles/apple/`) | **Apple Keynote / Product Reveal** — Obsidian Dark / Alabaster Light contrast, physics springs, 3D-tilted mockups, specular sweeps, animated callouts, subtle SFX, optional talking-head footage. | Product reveals, feature launches, sleek talking-head edits. |
| **Mode 5** | `mode5` / `desk` (`video/src/styles/mode5/`) | **Dynamic Editorial Desk** — warm graph-paper canvas, top-anchored mixed `Inter` + crimson italic `Instrument Serif` captions, animated hand-drawn red-ink SVG markup, subject-driven monitor/terminal/diagram cutouts, marker & keyboard SFX, optional presenter avatar. | High-retention whiteboard breakdowns, architecture & repo deep dives. |
| **Mode 6** | `mode6` / `visual` (`video/src/styles/mode6/`, `soctra.image_prep`) | **Nano Banana Visual Storyteller** — custom high-res artwork per scene with automatic local transparent PNG cutouts (`rembg` + floodfill fallback), glowing studio backdrops, Ken Burns drift, and TikTok-safe captions. | Concept explainers, product spotlights, visually rich storytelling. |

All theme palettes, typography, and isolated mode components live under [`video/src/theme.ts`](video/src/theme.ts) and `video/src/styles/`.

---

## How the Pipeline Works

```mermaid
flowchart TD
    A["Video Links / GitHub Repos / Topics"] --> B["1. Research & Transcribe<br/>yt-dlp + faster-whisper (Silero VAD) + cache"]
    B --> C["2. Open-Loop Scripting<br/>Fact-grounded curiosity beats + validator (soctra.loops)"]
    C --> D["3. Local Voice & Timing<br/>Kokoro-82M TTS + word-level timestamps (soctra.voice)"]
    D --> E["4. Sound Design & Mix<br/>Wyzowl CC0 SFX on sync points + ducking (soctra.sfx)"]
    E --> F["5. Multi-Mode 9:16 Render<br/>Remotion (Modes 1, 2, 4, 5, 6) or Blender EEVEE (Mode 3)<br/>+ 0.5s frame-diff Motion QA (soctra.motion_check)"]
    F --> G["6. Human Approval Gate<br/>Preview final MP4 + caption before posting (soctra.publish)"]
```

### Core Capabilities
- **Multi-Platform Transcription (`soctra.api`, `soctra.media`, `soctra.transcriber`):** YouTube (captions-first with Whisper fallback), Instagram Reels/posts, TikTok, and X. Local `faster-whisper` with Silero VAD, smart `(platform, video_id)` caching, batch queues, and `.txt`, `.md`, `.srt`, `.json` exports.
- **Honest Open-Loop Scripting (`soctra.loops`):** Structures 5–8 curiosity beats where every reveal is tied to a verified `fact_id`, with automated retry validation (`validate_loops`) and 250 ms reveal pauses.
- **Local Neural Voiceovers (`soctra.voice`):** Runs **Kokoro-82M** (Apache 2.0) on CPU across multiple voices and languages (including multi-character dialogue) with exact word timestamps.
- **Sync-Point Sound Design (`soctra.sfx`):** Places local **Wyzowl CC0-1.0** SFX (whooshes, pops, hits, keyboard clacks, markers, stings) on visual sync points, mixed relative to voice loudness with automatic speech ducking.
- **Motion QA & Keyword Captions (`soctra.motion_check`, `soctra.captions`):** Highlights 1–2 high-signal keywords per chunk inside TikTok/Reels safe zones and runs 0.5 s frame-diff checks so no static slides slip through.
- **Safety & Human-in-the-Loop Guardrails (`soctra.research`, `soctra.publish`):** Daily/session research caps, strict copyright guardrails (facts & ideas only — never copy creator media), and an explicit human approval gate before publishing.

---

## Usage Examples

### 1. Render a Vertical Video from a Script (Python API)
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

### 2. Render a Plan JSON via CLI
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
Secrets are never stored in `soctra.toml` — use OS Keyring (`pip install soctra[publish]`) or `SOCTRA_<PLATFORM>_<KEY>` environment variables (e.g. `SOCTRA_TIKTOK_ACCESS_TOKEN`).

### 6. Modular Agent Skills
Invoke any visual mode or research/analysis stage directly in your coding agent via `.agents/skills/`:
- `/mode1` (`paper`/`swiss`/`ember`), `/mode2` (`style2`), `/mode3` (Blender 3D), `/mode4` (Apple Keynote + launch-video pacing), `/mode5` (Editorial Desk graph-paper), `/mode6` (Visual Storyteller + transparent cutouts).
- `/soctra-research` — zero-API multi-platform discovery (`soctra discover <reddit|x|youtube|github|web> <query>`) + budgeted Instagram Reels.
- `/soctra-analyze-ref` — shot-by-shot reference video pacing forensics (`soctra analyze-ref <video_or_VIDEO.md>`).

---

## Configuration (`soctra.toml`)

<details>
<summary><strong>View full <code>soctra.toml</code> reference</strong> (all fields optional, local-safe defaults)</summary>

```toml
# Transcription & caching
model_size = "small"      # tiny, base, small, medium, large-v2, large-v3, turbo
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
lang = "a"                # a = US English, b = UK English, f = French, e = Spanish, ...
name = "af_heart"         # e.g. af_heart, am_michael, bm_george
speed = 1.0

[audio]
sfx_enabled = true
sfx_relative_db = -10.0   # mixed relative to measured voice loudness
sfx_density = "normal"    # low | normal | high

[loops]
min_beats = 5
max_beats = 8
max_hook_words = 10
max_delay_beats = 2
series_teaser = false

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
tiktok_driver = "api_draft"     # api_draft | browser_stage
ig_driver = "graph_dev"         # graph_dev | browser_stage
x_driver = "browser_stage"      # browser_stage | api_v2
reddit_driver = "browser_stage" # browser_stage | praw
```

</details>

---

## Project Layout & Spec-Driven Workflow

Built with **AI-DLC + Spec-Driven Development** — every module has an approved spec in [`specs/`](specs/), architectural rationale in [`DECISIONS.md`](DECISIONS.md), and asset license provenance in [`ASSETS.md`](ASSETS.md).

- `soctra/` — Python engine (transcription, research, open-loop validator, Kokoro TTS, Wyzowl SFX mixer, motion QA, Remotion & Blender 3D pipelines, publish gate)
- `video/` — Remotion React composition engine for Modes 1, 2, 4, 5, and 6
- `assets/` — Local CC0 sound effects (`assets/sfx/`) and license-checked visual library (`assets/library/`)
- `.agents/skills/soctra-content-engine/SKILL.md` — End-to-end agent operating manual
- `specs/` — Approved unit specifications (`01` through `34`)
- `tests/` — Automated pytest suite (`pytest -v`)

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

## Contributing & License

Contributions, issues, and new visual modes are welcome — see [`CONTRIBUTING.md`](CONTRIBUTING.md).
Licensed under the [MIT License](LICENSE). If Soctra saves you money on cloud video APIs, consider leaving a star!
