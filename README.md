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
