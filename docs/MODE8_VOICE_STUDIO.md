# Mode 8 — Voice Studio (Audio-to-Video)

> **Transform your own voice recordings into professionally captioned short-form videos.**

Mode 8 (`theme_mode="mode8"` or `"voice_studio"`) is Soctra's **audio-to-video** production mode. Instead of generating a script and synthesizing a voice with Kokoro TTS, you bring **your own voice recording**, Soctra transcribes it locally, aligns word timestamps, lets you edit captions visually in a live 9:16 preview, and renders a **1080×1920 MP4 (H.264 + AAC)** that contains **your exact original audio**.

`theme_mode="default"` and Modes 1–6 are completely unchanged.

---

## 1. Quick Start

### Interactive Web Studio (`soctra studio`)

```bash
soctra studio
# Options:
soctra studio --host 127.0.0.1 --port 8765 --no-browser --config soctra.toml
```

- Binds strictly to `127.0.0.1` by default (localhost only).
- Uses Python's standard-library `ThreadingHTTPServer` (no Flask/FastAPI needed).
- Supports HTTP `Range` requests so audio/video seeking in Chrome works smoothly.

### CLI One-Shot (`soctra voice-studio`)

```bash
soctra voice-studio recording.mp3 \
  --language auto \
  --model small \
  --preset bold_tiktok \
  --bg-type gradient \
  --engine ffmpeg \
  --output output/voice_studio.mp4
```

| Flag | Default | Description |
|---|---|---|
| `<audio_path>` | required | MP3, WAV, M4A, AAC, or FLAC recording |
| `--language` | `auto` | `auto`, `en`, `es`, `ar`, or any Whisper language code |
| `--model` | `small` | `tiny`, `base`, `small`, `medium`, `large-v3` |
| `--preset` | `bold_tiktok` | `classic`, `bold_tiktok`, `word_highlight`, `karaoke`, `minimal_pro`, `large_centered` |
| `--bg-type` | `gradient` | `solid`, `gradient`, `soctra_theme` |
| `--engine` | `ffmpeg` | `ffmpeg` (fast, default), `remotion` (React Mode 8), or `auto` |
| `--output` | `output/voice_studio/<id>.mp4` | Destination MP4 path |
| `--no-vad` | off | Disable Silero VAD filtering |
| `--no-use-whisperx` | off | Skip WhisperX forced alignment and use `faster-whisper` timestamps directly |
| `--fps` | `30` | Frame rate (`30` or `60`) |
| `--config` | none | Path to `soctra.toml` |

---

## 1B. AI-Directed Multi-Scene Videos from Your Own Voice (`build_video_from_recording`)

Mode 8 doesn't limit you to a single static background — it also acts as the **audio front-end for all Soctra visual modes** (`default`, `paper`/`swiss`/`ember`, `style2`, `apple`, `mode5`/`desk`, `mode6`/`visual`, `mode7`/`creator`):

1. **Analyze your recording into word/segment JSON**:
   ```bash
   soctra voice-analyze recording.mp3 --language ar-MA --model small --out output/recording.timing.json
   ```
   Or via Python: `voice_result_from_recording(Path("recording.mp3"), language="ar-MA", ...)` (also supports `edited_segments=...` if you fixed Darija/dialect wording first, and `load_voice_result(Path(...))` to reload saved timing JSON).
2. **Design multi-scene visuals (`ScriptScene` or timestamped `SceneSpec`)** matching what you spoke — your AI agent reads the transcript + timestamps and builds diagrams, code blocks, red-ink callouts, cutouts, or a Mode 7 presenter avatar with `avatar_pose`.
3. **Render in any Soctra mode without Kokoro TTS**:
   ```python
   from pathlib import Path
   from soctra import ScriptScene, build_video_from_recording, voice_result_from_recording

   voice = voice_result_from_recording(
       Path("my_voice.mp3"),
       language="en",
       model_size="small",
       output_dir=Path("output/reel"),
       stem="my_reel",
   )
   scenes = [
       ScriptScene(
           type="creator_meme_hook",
           title="Stop leaking keys",
           narration="Hello everyone today we stop shipping raw API keys",
           avatar_pose="shocked",
           stamp_text="STOP",
       ),
       ScriptScene(
           type="creator_code_walkthrough",
           title="Use environment variables",
           narration="Always load secrets from your environment file",
           code="import os\nkey = os.environ['API_KEY']",
           language="config.py",
           highlight_lines=[2],
           avatar_pose="pointing_one",
       ),
   ]
   result = build_video_from_recording(
       title="Stop leaking keys",
       scenes=scenes,
       caption="My voice + AI-directed Mode 7 visuals",
       output_dir=Path("output/reel"),
       voice_result=voice,
       theme_mode="mode7",  # or "default", "mode5", "mode6", "apple", "style2", "paper", ...
   )
   ```
4. **RTL across all modes**: When spoken words include Arabic/Darija script, Mode 1–7 caption components automatically switch to right-to-left inline BiDi (`Cairo` font, `dir="rtl"`, `unicode-bidi: normal`) so mixed Arabic + English renders accurately without reversing English phrases.

---

## 2. Dependencies & Installation

Soctra's base install already includes `faster-whisper`, `numpy`, and `Pillow`. Mode 8 uses **only** those plus Python stdlib (and optional `whisperx`).

### System tools

- **FFmpeg + FFprobe** (strongly recommended):
  - Decodes MP3/M4A/AAC/FLAC to 16 kHz mono PCM WAV for transcription.
  - Generates waveform peak bars and probes audio duration/channels/sample rate.
  - Powers the default **Fast FFmpeg** renderer (ASS captions + background + original audio mux).
  - Without `ffmpeg`, only `.wav` files can be converted via stdlib fallback, and FFmpeg rendering is unavailable.

### Optional WhisperX forced alignment

```bash
pip install "soctra[align]"   # installs whisperx>=3.3.0
# or directly:
pip install "whisperx>=3.3.0"
```

- When installed and supported for the detected language, Mode 8 runs `whisperx.load_align_model` + `whisperx.align` during the `aligning_words` stage.
- **Graceful automatic fallback**: if `whisperx` is not installed, raises an import/runtime error, or does not support the language (e.g., some dialects), Mode 8 **never crashes**. It records a human-readable `alignment_warning` and uses `faster-whisper`'s native `word_timestamps=True` (engine `"faster-whisper"`), falling back to `"proportional"` only if timestamps are entirely missing.

### Remotion engine (optional)

The **Remotion Studio** engine renders `video/src/styles/mode8/Mode8Video.tsx` via the existing `ExplainerVideo` composition (`themeMode="mode8"`).

- Requires Node.js 20+, `npx`, and `video/node_modules` installed (`cd video && npm install`).
- Uses only packages already installed in `video/` (`remotion`, `@remotion/google-fonts`, `react`). No extra npm packages are needed.
- Stages the original audio and optional background image/video into `video/public/staged_m8_*` during render and cleans them up in `finally`.

---

## 3. Model Downloads, Cache & Hardware

- **First-run download**: `faster-whisper` downloads CTranslate2 model weights from HuggingFace on first use of a given model size. This requires internet **once**; subsequent runs are cached and offline-capable.
- **Cache location**: standard HuggingFace hub cache (`~/.cache/huggingface/hub` on Linux/macOS, `%USERPROFILE%\.cache\huggingface\hub` on Windows), or `$HF_HOME/hub` if `HF_HOME` is set. `soctra studio` reports which model sizes are already cached in `GET /api/capabilities`.
- **CPU vs GPU**:
  - CUDA detection uses `ctranslate2.get_cuda_device_count()`.
  - `device="auto"` resolves to `"cuda"` when CUDA devices are present, otherwise `"cpu"`.
  - `compute_type="auto"` resolves to `"float16"` on CUDA and `"int8"` on CPU.
  - Recommended CPU models: `base` or `small`. Recommended GPU models: `medium` or `large-v3`.
- **VRAM / RAM**: `tiny`/`base` are light and fast for long recordings; `medium`/`large-v3` give better accuracy on accents/noise at higher compute cost.

---

## 4. Supported Formats & Limits

- **Voice audio**: `.mp3`, `.wav`, `.m4a`, `.aac`, `.flac` (non-empty, non-corrupted, duration > 0).
- **Background images**: `.png`, `.jpg`, `.jpeg`, `.webp` (scaled & center-cropped to 1080×1920).
- **Background videos**: `.mp4`, `.webm`, `.mov` (looped with `-stream_loop -1`, scaled & cropped to 1080×1920, muted — audio comes only from your voice recording).
- **Upload limit**: 200 MB per HTTP request.
- **Security**:
  - Server binds to `127.0.0.1` by default.
  - `project_id` and `job_id` validated against strict regex `^[a-f0-9]{8,32}$`.
  - Static asset serving restricts filenames to `index.html`, `styles.css`, and `app.js` (no path traversal).

---

## 5. Pipeline Stages (Real Discrete Stages — Never Fake Percentages)

Transcription job stages:
1. `loading_audio` — converts original to temporary 16 kHz mono WAV for STT (deleted in `finally` immediately after use).
2. `transcribing` — runs `faster-whisper` `WhisperModel.transcribe(..., vad_filter=..., word_timestamps=True)` on float32 PCM16 arrays (no `av.open` fragility). Models are cached in memory by `(model_size, device, compute_type)`.
3. `aligning_words` — tries `whisperx` alignment if enabled/installed, else uses `faster-whisper` native word timestamps (with monotonic repair).
4. `preparing_captions` — groups words into `CaptionSegment`s by sentence punctuation (`.`, `?`, `!`, `؟`, Arabic comma `،` for chunks ≥ 3 words), pauses `> 0.75s`, or `max_words_per_caption`; detects `rtl` via language and script.
5. `ready` — project saved to `.soctra_cache/voice_studio/<project_id>/project.json` for editing.

Export job stages:
- `preparing_render` → `rendering_video` → `encoding_mp4` → `done` (or `error` with plain-language `error` message).

---

## 6. Editing & Re-alignment

- **Split**: splits a segment at a chosen word index (or midpoint) into two new segments with unique IDs.
- **Merge**: merges a segment with the next segment.
- **Edit text**: redistributes word timings proportionally inside the segment's `[start, end]` window (character-weighted in the web UI).
- **Edit word**: updates a single word's text, start, and/or end (clamped monotonic).
- **Max words per caption / Regroup**: re-chunks `project.words` into new segments.
- **Re-align**: runs `realign_edited_segments` on your edited segment texts. Uses `whisperx.align` per segment when available, otherwise character-length-proportional timing inside each segment's window (always monotonic, never crashes).

---

## 7. Caption Presets & Backgrounds

### Six Caption Presets

| Key | UI Label | Look & Animation |
|---|---|---|
| `classic` | Classic | Clean white text, subtle dark box (`BorderStyle=3` / rgba box), bottom position, `fade` |
| `bold_tiktok` | Bold TikTok | Heavy Inter 800, thick dark outline, gold active word pop/highlight, bottom |
| `word_highlight` | Word Highlight | Clean sans with electric blue active word highlight |
| `karaoke` | Karaoke | Progressive sweep (`\kf` in ASS, progressive gold/blue fill in preview/Remotion) |
| `minimal_pro` | Minimal Pro | Restrained Instrument Serif editorial typography, soft shadow, compact size |
| `large_centered` | Large Centered | Big impactful 3-word centered captions with pop/bounce |

### Backgrounds

- `solid` — solid `#RRGGBB` color.
- `gradient` — smooth NumPy angled linear gradient (`gradient_from`, `gradient_to`, `gradient_angle`) with 5 editorial presets (`Midnight Ink`, `Paper Dawn`, `Slate Studio`, `Cobalt Fade`, `Warm Editorial`).
- `image` / `video` — uploaded media.
- `soctra_theme` — procedural Soctra-branded backgrounds with grid lines and soft vignette:
  - `paper_grid` (off-white `#FAFAF9` square grid + margin line)
  - `dark_navy_grid` (`#0B1220` navy grid with blue glow)
  - `dark_ide` (dark charcoal IDE code-gutter aesthetic)
  - `editorial_desk` (warm ivory paper desk with red-ink marks)

---

## 8. Multilingual, Arabic & Darija Notes

- **Verbatim transcription**: Soctra passes `language` to Whisper and never translates. Spoken words are preserved as recognized.
- **Language choices in Studio**:
  - `Auto-detect` (language `None` -> Whisper auto-detect)
  - `English (en)`
  - `Spanish (es)`
  - `Arabic (ar)`
  - `Moroccan Darija (ar-MA)` — `ar-MA` (and `ar-MA` / `ar_MA` region variants) is normalized to Whisper's base language code `ar` before calling `model.transcribe(...)` and WhisperX (`whisperx` / alignment models only accept base codes like `ar`), while `is_rtl_language("ar-MA")` stays `True` so RTL layout is kept. Whisper transcribes Darija speech using Arabic script and dialect vocabulary (no translation). Accuracy depends on mic quality, background music/noise, model size, and code-switching.
- **RTL support**:
  - Detects Arabic/Hebrew/Persian/Urdu scripts via Unicode ranges (`\u0600-\u06FF`, `\u0750-\u077F`, `\u08A0-\u08FF`, `\uFB50-\uFDFF`, `\uFE70-\uFEFF`), plus RTL language codes (`ar`, `ar-MA`, `he`, `fa`, `ur`).
  - ASS output wraps full RTL/mixed dialogue lines in `\u202B...\u202C` embeddings for correct bidi ordering, uses inline `\1c` color overrides (never mid-line `\r` style resets) so libass shaper/BiDi runs are not split, uses `Cairo` fallback font for RTL, and keeps safe margins (`MarginL=72, MarginR=72, MarginV=260` bottom / `220` top).
  - Studio preview and Remotion use CSS `dir="rtl"` + `direction: rtl` + `unicode-bidi: normal` with `display: inline` word spans separated by normal spaces (no `inline-block` or per-word `unicode-bidi: plaintext` in RTL) for natural Arabic joining and bidi ordering.

### Empirical Test Findings (CPU `faster-whisper base`)

We tested real recordings with `faster-whisper` `base` on CPU (int8). Practical findings:

- **Clean English speech**: transcribed essentially verbatim with accurate native word timestamps (no WhisperX required).
- **Real Moroccan Darija + English code-switching over background music**:
  - With `language="auto"`, Whisper `base` **misdetected the language as Albanian (`sq`)** and produced Latin-script phonetic gibberish instead of Arabic.
  - Explicitly forcing `ar` (or `ar-MA`, which maps to `ar`) **enabled RTL correctly and captured embedded English words**, but **Darija over background music was still heavily garbled on `base`**.
- **Recommendations**:
  1. **Explicitly select `ar-MA` or `ar`** for Darija/Arabic rather than relying on `auto` (especially with music or code-switching).
  2. Record **clean speech without heavy background music**, close to the microphone.
  3. Use a larger Whisper model (`medium` or `large-v3`) where your hardware/RAM permits — `base` and `small` struggle with dialectal Darija over music.
  4. **Always review and edit captions in Step 3 (Caption Editor)** — fix misheard dialect words and use **Re-align** before exporting your MP4.
  - Override direction anytime with Direction: `Auto` / `LTR` / `RTL`.

### Font note for Arabic in FFmpeg exports

FFmpeg's `ass` filter uses system-installed fonts via fontconfig/libass. If `Cairo` is not installed on your OS, install `Cairo` or pick `Arial` — or use the **Remotion Studio** engine, which bundles `Cairo` and `Noto Sans Arabic` via `@remotion/google-fonts`.

---

## 9. Original Audio Guarantee

- `project.audio.path` always points to the **original uploaded bytes** stored at `.soctra_cache/voice_studio/<project_id>/audio.<ext>`.
- Temporary 16 kHz WAVs are created **only** in `.soctra_tmp` for transcription/waveform extraction and deleted immediately.
- FFmpeg rendering maps `-map 0:v:0 -map 1:a:0` from `project.audio.path` directly with `-c:a aac -b:a 192k` (standard container encoding for MP4, no voice alteration, pitch shift, or TTS). No Kokoro voice model is ever invoked in Mode 8.

---

## 10. HTTP API Reference

Base URL: `http://127.0.0.1:8765`

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | Studio UI page |
| `GET` | `/assets/<index.html\|styles.css\|app.js>` | Static UI assets |
| `GET` | `/api/capabilities` | Runtime device/CUDA, `faster-whisper`/`whisperx`/`ffmpeg`/`remotion` availability, cached models, presets, mode catalog |
| `GET` | `/api/projects` | List recent projects |
| `POST` | `/api/projects/upload` | Upload audio (raw body + `X-Filename` header **or** `multipart/form-data`) |
| `GET` | `/api/projects/<id>` | Fetch project JSON |
| `GET` | `/api/projects/<id>/audio` | Stream original audio (supports `Range`) |
| `POST` | `/api/projects/<id>/background` | Upload background image/video |
| `GET` | `/api/projects/<id>/background` | Stream background media (supports `Range`) |
| `POST` | `/api/projects/<id>/transcribe` | Start async transcription job (`language`, `model_size`, `vad_filter`, `use_whisperx`) |
| `POST` | `/api/projects/<id>/realign` | Re-align edited segment texts (synchronous) |
| `PUT` | `/api/projects/<id>/captions` | Save segment/style/background edits (`regroup: true` to re-chunk) |
| `POST` | `/api/projects/<id>/export` | Start async MP4 export job (`engine`, `fps`) |
| `GET` | `/api/projects/<id>/export.mp4` | Stream/download rendered MP4 (supports `Range`) |
| `GET` | `/api/jobs/<job_id>` | Poll job status (`stage`, `message`, `done`, `error`, `result_path`) |

---

## 11. Troubleshooting

- **"No speech was detected in this audio" (`NoSpeechError`)**
  - Recording may be silent, corrupted, or masked by background noise. Try `--no-vad` (uncheck Silero VAD in UI) or a larger model (`medium`). Ensure the mic wasn't muted and file duration is > 0.
- **"Could not prepare audio for transcription" / non-WAV fails**
  - Install `ffmpeg` and ensure `ffmpeg` and `ffprobe` are on your `PATH` (`ffmpeg -version`).
- **Whisper model download hangs or fails offline**
  - Pre-download while online: run a short transcription once. Models are cached in `~/.cache/huggingface/hub` (or `HF_HOME`). Check disk space and proxy/firewall settings.
- **Out of memory / CUDA errors**
  - Switch to a smaller model (`small` -> `base`) or run on CPU (`soctra` auto-resolves `cpu` when CUDA isn't available).
- **WhisperX warning shown**
  - Expected when `whisperx` is not installed or doesn't support the detected language. Captions still use `faster-whisper`'s word timestamps. Install `pip install "soctra[align]"` if you want WhisperX alignment (note `whisperx` pins specific torch versions on some platforms).
- **Arabic characters appear disconnected or boxes (`□□□`) in FFmpeg export**
  - The system font chosen for ASS is missing Arabic glyphs on your OS. Pick `Cairo` (and install it system-wide) or `Arial`, or render with `--engine remotion` (uses Google Fonts `Cairo` / `Noto Sans Arabic`).
- **Remotion export fails**
  - Run `cd video && npm install` and verify Node.js 20+ is installed (`node -v`, `npx --version`). Use `--engine ffmpeg` for fast local export without Node.
- **Port 8765 already in use**
  - Start Studio on another port: `soctra studio --port 8766`.

---

## 12. Project Layout

Mode 8 adds isolated modules without touching Modes 1–6 defaults:

- `soctra/voice_studio/` — `models.py`, `audio.py`, `transcribe_align.py`, `captions.py`, `render.py`, `jobs.py`
- `soctra/studio_server.py` + `soctra/studio_ui/` — localhost HTTP API + vanilla JS Studio UI
- `video/src/styles/mode8/Mode8Video.tsx` — Remotion Mode 8 composition (`Mode8VoiceStudioVideo`)
- `.soctra_cache/voice_studio/<project_id>/` — per-project `project.json`, `audio.<ext>`, optional `bg.<ext>`
- `output/voice_studio/` — default MP4 export directory
