# Soctra

**A 100% free, local-only AI content engine for researching, scripting, voicing, sound-designing, and rendering vertical (`9:16`, `1080×1920`) short-form videos — powered by open-source tools on your own machine.**

- **Zero paid APIs, zero subscriptions, zero cloud servers.** Everything runs locally on your own computer and home connection.
- **End-to-end production pipeline:** Transcribe social videos or inspect repos → structure fact-grounded open-loop scripts → synthesize local Kokoro-82M neural voiceovers with word timings → mix & duck CC0 sound effects → render across **6 distinct 2D, 3D & AI-visual video modes** → preview and approve before publishing.
- **Agent-ready & modular:** Works as an autonomous AI agent workflow (`.agents/skills/soctra-content-engine/SKILL.md`), a clean importable Python library (`soctra.*`), and a CLI (`soctra`).

---

## How the Pipeline Works

```text
  Video Links / Repos / Topics
             │
             ▼
  1. Research & Transcribe    yt-dlp + faster-whisper (Silero VAD) + smart cache
             │                Outputs: .txt, .md, .srt, .json
             ▼
  2. Open-Loop Scripting      Fact-grounded curiosity beats + strict validator (soctra.loops)
             │
             ▼
  3. Local Voice & Timing     Kokoro-82M TTS + word-by-word timestamps (soctra.voice)
             │
             ▼
  4. Sound Design & Mix       Wyzowl CC0 SFX placed on sync points + voiceover ducking (soctra.sfx)
             │
             ▼
  5. Multi-Mode 9:16 Render   Remotion (Modes 1, 2, 4, 5) or Blender 5.3 EEVEE (Mode 3)
             │                Motion QA & frame-diff verification (soctra.motion_check)
             ▼
  6. Human Approval Gate      Review final MP4 + caption before posting (soctra.publish)
```

---

## Six Video Production Modes (`1080×1920`)

Soctra keeps each visual style isolated so you can pick the right look for every video without touching the voice, SFX, or caption engines:

| Mode | `theme_mode` / Module | Visual Style | Best For |
|---|---|---|---|
| **Mode 1** | `paper` *(default)*, `swiss`, `ember` (`video/src/`) | **Cardless Editorial Motion** — oversized typography, 4-layer living stage (spotlight, parallax ghost type, grain, vignette), SVG reveals, keyword captions. | Fast developer explainers, repo spotlights, punchy hooks. |
| **Mode 2** | `style2` (`video/src/styles/style2/`) | **Swiss Minimalist Editorial** — off-white canvas, mixed-weight typography, coral starbursts, thin grids, floating browser & phone mockups. | Design-led explainers, tool launches, clean tech breakdowns. |
| **Mode 3** | `soctra.video_3d` + Blender 5.3 (`ahujasid/mcp-for-blender`) | **Stylized 3D Animated Videos** — toy-proportioned 3D characters, cozy room sets, live in-scene UI screens, multi-camera cuts, GPU EEVEE rendering, lip-sync & captions. | Viral 3D cartoon skits, character dialogues, visual storytelling. |
| **Mode 4** | `apple` (`video/src/styles/apple/`) | **Apple Keynote / Product Reveal** — Obsidian Dark / Alabaster Light contrast, physics springs, 3D-tilted mockups, specular sweeps, animated callouts, subtle SFX, optional talking-head footage. | Product reveals, feature launches, sleek talking-head edits. |
| **Mode 5** | `mode5` / `desk` (`video/src/styles/mode5/`) | **Dynamic Editorial Desk** — warm graph-paper canvas, top-anchored mixed `Inter` + crimson italic `Instrument Serif` captions, animated hand-drawn red-ink SVG markup, subject-driven monitor/terminal/diagram cutouts, marker & keyboard SFX, optional presenter avatar. | High-retention whiteboard breakdowns, architecture & repo deep dives. |
| **Mode 6** | `mode6` / `visual` (`video/src/styles/mode6/`, `soctra.image_prep`) | **Nano Banana Visual Storyteller** — custom high-res artwork generated per scene via Nano Banana (`image-generator`), with automatic local zero-background transparent PNG cutouts (`rembg` + floodfill fallback), glowing studio backdrops, Ken Burns drift, and TikTok-safe captions. | Concept explainers, product spotlights, visually rich storytelling. |

All theme palettes, typography, and isolated mode components live under [video/src/theme.ts](video/src/theme.ts) and `video/src/styles/`.

---

## Core Capabilities

- **Multi-Platform Transcription (`soctra.api`, `soctra.media`, `soctra.transcriber`):** Supports YouTube (captions-first with Whisper fallback), Instagram Reels/posts, TikTok, and X. Runs `faster-whisper` locally with Silero VAD (`vad_filter = true`), caches by `(platform, video_id)`, queues batch jobs with progress callbacks, and exports `.txt`, `.md`, `.srt`, and `.json`.
- **Honest Open-Loop Scripting (`soctra.loops`):** Structures scripts into 5–8 curiosity beats where every answer is tied to a verified `fact_id`, with automated retry validation (`validate_loops`), 250 ms reveal pauses, and visual tease-to-reveal mapping.
- **Local Neural Voiceovers (`soctra.voice`):** Runs **Kokoro-82M** (Apache 2.0) on CPU across multiple voices and languages (including multi-character dialogue) with exact word-by-word timestamps.
- **Sync-Point Sound Design (`soctra.sfx`):** Uses the **Wyzowl SFX Kit** (`CC0-1.0`, local WAV library) to align whooshes, pops, hits, keyboard clacks, markers, and stings to exact visual sync points, mixed relative to voice loudness with automatic speech ducking.
- **Motion QA & Keyword Captions (`soctra.motion_check`, `soctra.captions`):** Automatically highlights 1–2 high-signal keywords per chunk inside TikTok/Reels safe zones and verifies rendered videos via 0.5 s frame-diff checks so no static slides slip through.
- **Safety & Human-in-the-Loop Guardrails (`soctra.research`, `soctra.publish`):** Configurable daily/session research caps, stop-on-anomaly browser rules, strict copyright rules (facts & ideas only — never copy creator media), and an explicit human approval gate before anything is published.

---

## Quick Start

### 1. System Tools (`ffmpeg`, `yt-dlp`, Node.js)
On Windows (via `winget`):
```powershell
winget install Gyan.FFmpeg yt-dlp.yt-dlp OpenJS.NodeJS.LTS
```
On macOS / Linux, install `ffmpeg`, `yt-dlp`, and Node.js 18+ via your package manager (`brew` / `apt`).

### 2. Install Soctra (Python + Voice + Dev Tests)
```powershell
pip install -e ".[dev,voice]"
```
*(Omit `,voice` if you only need transcription without Kokoro TTS.)*

### 3. Install Remotion Video Engine (Modes 1, 2, 4, 5)
```powershell
cd video
npm install
```

### 4. Optional: Set Up Blender 3D Mode (Mode 3)
Mode 3 uses your local **Blender Desktop (5.x)** controlled safely via [`ahujasid/mcp-for-blender`](https://github.com/ahujasid/mcp-for-blender) for GPU-accelerated EEVEE rendering, live viewport framing, and free Poly Haven / Poly Pizza assets:
```powershell
python -m venv "$env:USERPROFILE\.mcp-for-blender\.venv"
& "$env:USERPROFILE\.mcp-for-blender\.venv\Scripts\pip.exe" install mcp-for-blender
& "$env:USERPROFILE\.mcp-for-blender\.venv\Scripts\mcp-for-blender.exe" install-addon
```
Always configure the MCP server with safe mode enabled and telemetry disabled:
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

# theme_mode: "paper" | "swiss" | "ember" | "style2" | "apple" | "mode5"
result = build_video_from_script(
    "SOCTRA ENGINE",
    scenes,
    "Local AI content engine #opensource #python",
    Path("output/demo"),
    theme_mode="mode5",
)
# result.approved stays False until you inspect result.video_path and approve
```

### 2. Render a Mode 4 (Apple Style) JSON Plan via CLI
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

### Modular Agent Skills & CLI Helpers
Invoke any visual mode or research/analysis stage directly in your coding agent via `.agents/skills/`:
- `/mode1` (Cardless Editorial `paper`/`swiss`/`ember`), `/mode2` (`style2`), `/mode3` (Blender 3D), `/mode4` (Apple Keynote + launch-video pacing), `/mode5` (Editorial Desk graph-paper), `/mode6` (Nano Banana visual storytelling + transparent cutouts).
- `/soctra-research` — zero-API multi-platform discovery (`soctra discover <reddit|x|youtube|github|web> <query>` via optional `agent-reach`) + budgeted Instagram Reels.
- `/soctra-analyze-ref` — shot-by-shot reference video pacing forensics (`soctra analyze-ref <video_or_VIDEO.md>` via optional `rea-video` or offline `VIDEO.md` parsing).

---

## Configuration (`soctra.toml`)

All fields are optional and default to local-safe values:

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
```

---

## Project Layout & Spec-Driven Workflow

Soctra is built using **AI-DLC + Spec-Driven Development**: every module has an approved specification in `/specs`, architectural rationale in [DECISIONS.md](DECISIONS.md), and license provenance for bundled assets in [ASSETS.md](ASSETS.md).

- `soctra/` — Python engine (transcription, research, open-loop validator, Kokoro TTS, Wyzowl SFX mixer, motion QA, Remotion & Blender 3D pipelines, publish gate)
- `video/` — Remotion React composition engine for Modes 1, 2, 4, and 5
- `assets/` — Local CC0 sound effects (`assets/sfx/`) and license-checked visual library (`assets/library/`)
- `.agents/skills/soctra-content-engine/SKILL.md` — Agent operating manual for end-to-end content production
- `specs/` — Approved unit specifications (`01` through `33`)
- `tests/` — Automated pytest suite (`pytest -v`)

---

## Optional Cookies Warning

By default, Soctra runs **without any login or cookies**.

> **WARNING:** If a public Instagram (or other platform) video fails without login and you choose to pass a `cookies.txt` file, **only use a throwaway account**. Instagram actively detects automated access and **can suspend or ban accounts** used with download tools. **Never use your main personal account.**

---

## Troubleshooting

- **`yt-dlp` outdated or downloads fail:** Social platforms change frequently — run `soctra update-ytdlp`.
- **"No speech detected":** The video is silent, music-only, or speech-free; Silero VAD intentionally avoids hallucinated transcripts.
- **Slow CPU transcription:** Switch `model_size = "tiny"` or `"base"` in `soctra.toml`.
- **Blender MCP connection refused (Mode 3):** Open Blender Desktop 5.x and verify `MCP for Blender` is enabled (`N` sidebar → **MCP for Blender** → **Start MCP Server**).
- **Private video / login required:** Private accounts cannot be accessed without authorization; Soctra reports a plain-language error without crashing.
