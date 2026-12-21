# Soctra

A 100% free, local-only tool that turns social media video links (YouTube, Instagram, TikTok, and X) into timestamped transcripts (`.txt`, `.md`, `.srt`, `.json`).

- **Zero paid APIs, zero accounts, zero cloud servers.** Everything runs locally on your own machine and home connection.
- **YouTube captions-first:** Fetches existing YouTube captions when available; falls back to local `faster-whisper` speech recognition when none exist.
- **Local speech recognition:** Uses `faster-whisper` on CPU (`small` model by default) with Silero VAD (`vad_filter = true`) to prevent hallucinated words on silence or music.
- **Smart caching:** Caches by `(platform, video_id)` so the same video is never downloaded or transcribed twice.
- **Dual interface:** Clean Python API (`soctra.transcribe`, `soctra.transcribe_batch`) for integration into larger software, plus a thin CLI (`soctra`).

---

## One-Command Setup

### 1. System tools (`ffmpeg` and `yt-dlp`)
On Windows (via `winget`):
```powershell
winget install Gyan.FFmpeg yt-dlp.yt-dlp
```
Or install `yt-dlp` via `pip` (included in step 2) and `ffmpeg` via your OS package manager (`brew install ffmpeg` on macOS, `sudo apt install ffmpeg` on Ubuntu/Debian).

### 2. Install Soctra & Python dependencies
```powershell
pip install -e ".[dev]"
```

---

## Usage

### CLI
Transcribe one or multiple links (queued sequentially with progress):
```powershell
soctra "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
soctra "https://www.instagram.com/reel/..." "https://www.tiktok.com/@user/video/..."
```

Useful flags:
- `--model tiny|base|small|medium|large-v3` — override Whisper model size
- `--language en` — force spoken language (default: auto-detect)
- `--output ./my_transcripts` — change output directory
- `--cookies cookies.txt` — optional cookies file (see warning below)
- `--keep-audio` — keep temporary audio files instead of deleting them
- `--no-update-check` — skip the startup `yt-dlp` version check

Update `yt-dlp` when platforms change:
```powershell
soctra update-ytdlp
```

### Python Library API
```python
from soctra import transcribe, transcribe_batch, load_config

# Single link
result = transcribe("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
print(result.language, result.source, result.text)
print(result.output_files)  # {"txt": Path(...), "md": ..., "srt": ..., "json": ...}

# Batch queue with progress callback
cfg = load_config("soctra.toml")
statuses = transcribe_batch(
    ["https://youtu.be/...", "https://x.com/user/status/..."],
    config=cfg,
    on_progress=lambda s: print(s.job_id, s.state, s.message),
)
```

### Content Engine & Remotion v2 (`1080×1920`)
Install Remotion dependencies once (`cd video && npm install`) and Kokoro (`pip install -e ".[dev,voice]"`):
```python
from pathlib import Path
from soctra import ScriptScene, build_video_from_script

scenes = [
    ScriptScene(type="popup", title="Free Local AI", badge="ZERO PAID APIS", body=["Runs on CPU"], narration="Run everything locally with zero paid APIs."),
    ScriptScene(type="diagram", title="How It Works", steps=["Link", "Audio", "Transcript", "Video"], narration="One pipeline turns any video link into a finished short."),
    ScriptScene(type="stat", title="Daily Limits", stats=[{"label": "Reels/session", "value": 30}], narration="Built-in budgets cap each session safely."),
]
result = build_video_from_script("SOCTRA ENGINE", scenes, "Local AI pipeline #python", Path("output/demo"))
# result.approved is False until you inspect result.video_path and confirm
```
Supported video modes via `theme_mode` (or JSON plans via `soctra render-plan <plan.json> [--fps 30|60]`):
- **Mode 1 (`paper` default, `swiss`, `ember`)**: Cardless editorial motion system in `video/src/`.
- **Mode 2 (`style2`)**: Swiss minimalist editorial motion with mixed-weight typography, coral starbursts, and floating mockups (`video/src/styles/style2/`).
- **Mode 3 (`soctra.video_3d`)**: Blender MCP 3D compositing with word-highlighted ASS captions.
- **Mode 4 (`apple`)**: Apple Keynote / product-reveal style with Obsidian Dark / Alabaster Light contrast, physics springs, 3D-tilted mockups, SVG callouts, subtle SFX, and optional talking-head `<OffthreadVideo>` compositing (`video/src/styles/apple/`).
- **Mode 5 (`mode5` / `desk`)**: Editorial graph-paper desk with top-anchored mixed `Inter` + crimson italic `Instrument Serif` captions, hand-drawn red-ink SVG markup, 8 cutout/monitor/terminal templates, tactile pen/keyboard SFX, and optional `presenter_image` avatar slot (`video/src/styles/mode5/`).

All core theme palettes and fonts live in [video/src/theme.ts](video/src/theme.ts) and their isolated `video/src/styles/*` modules.

### Modular Agent Skills & CLI Helpers
Invoke any visual mode or research/analysis stage directly in your coding agent via `.agents/skills/`:
- `/mode1` (Cardless Editorial `paper`/`swiss`/`ember`), `/mode2` (`style2`), `/mode3` (Blender 3D), `/mode4` (Apple Keynote + launch-video pacing), `/mode5` (Editorial Desk graph-paper).
- `/soctra-research` — zero-API multi-platform discovery (`soctra discover <reddit|x|youtube|github|web> <query>` via optional `agent-reach`) + budgeted Instagram Reels.
- `/soctra-analyze-ref` — shot-by-shot reference video pacing forensics (`soctra analyze-ref <video_or_VIDEO.md>` via optional `rea-video` or offline `VIDEO.md` parsing).

---

## Configuration (`soctra.toml`)

Edit `soctra.toml` in your working directory (all fields are optional):
```toml
model_size = "small"   # tiny, base, small, medium, large-v2, large-v3, turbo
device = "cpu"
compute_type = "int8"
# language = "en"      # omit for auto-detect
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
lang = "a"
name = "af_heart"
speed = 1.0

[blender]
width = 1080
height = 1920
fps = 30
render_dir = "output/blender"
```

---

## Optional Cookies Warning

By default, Soctra runs **without any login or cookies**.

> **WARNING:** If a public Instagram (or other platform) video fails without login and you choose to pass a `cookies.txt` file, **only use a throwaway account**. Instagram actively detects automated access and **can suspend or ban accounts** used with download tools. **Never use your main personal account.**

---

## Troubleshooting

- **"yt-dlp is outdated" or downloads suddenly fail:** Social platforms change frequently. Run `soctra update-ytdlp`.
- **"No speech detected":** The video is silent, music-only, or an image post without speech; VAD filtering intentionally prevents hallucinated text.
- **Slow CPU transcription:** Set `model_size = "tiny"` or `"base"` in `soctra.toml` for faster transcription on older CPUs.
- **Private video / login required:** Private accounts cannot be accessed without authorization, and Soctra will report a plain-language error without crashing.

---

## Optional 3D Style (`SafeBlenderMCP` / `smcp`)

If you use the optional 3D style (`soctra.video_3d`), build `safe-blender-mcp` (`cargo build --release --locked`) and configure its `policy.toml` with `preset = "render"` and `allow_write` pointing to Soctra's `[blender].render_dir` (default `output/blender`):

```toml
preset = "render"
read_only = false
allow_read = ["C:\\Users\\hatim\\Downloads\\soctra\\output\\blender"]
allow_write = ["C:\\Users\\hatim\\Downloads\\soctra\\output\\blender"]
```

Soctra's `[blender]` defaults in `soctra.toml` (`width = 1080`, `height = 1920`, `fps = 30`) match TikTok's 9:16 portrait format.
