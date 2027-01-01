---
name: mode8
description: Create a Soctra Mode 8 (Voice Studio — Audio-to-Video) vertical 1080x1920 video from the user's OWN voice recording, with local faster-whisper transcription, optional WhisperX alignment, 6 caption presets, Arabic/RTL support, and an interactive local Studio web UI. Never re-synthesize the user's voice with TTS.
---

# Mode 8 — Voice Studio (Audio-to-Video)

Mode 8 is **audio-to-video**: the input is a **voice recording the user provides** (`.mp3`, `.wav`, `.m4a`, `.aac`, `.flac`), not a topic or script.

## Non-negotiable Rules

1. **Preserve the user's original recording.** The exact uploaded file (`project.audio.path`) is muxed into the final MP4. **NEVER** pass the recording through Kokoro TTS or replace it with a synthesized voice.
2. **Preserve spoken words verbatim.** Transcription never translates and never rewrites the user's spoken language.
3. **Real discrete stages only.** Report stage names (`loading_audio`, `transcribing`, `aligning_words`, `preparing_captions`, `ready`, `preparing_render`, `rendering_video`, `encoding_mp4`, `done`). Never show fake progress percentages.
4. **Human approval before publishing.** Mode 8 produces an MP4 locally; publishing follows Soctra's standard draft-first, human-approved flow.
5. **Honest engine reporting.** If `whisperx` is not installed or fails for a language, fall back automatically to `faster-whisper` native `word_timestamps=True` and tell the user via `alignment_warning`.

## When to Use Mode 8

- The user already recorded a voice memo, podcast intro, Reel voiceover, or narration and wants animated captions + background.
- The user wants to click and edit caption segments/words, switch presets, and preview in real time before exporting.
- Multilingual recordings (English, Spanish, French, Arabic, Darija, etc.) including **RTL Arabic**.

## Two Ways to Run

### 1. Interactive Soctra Studio (Recommended for editing & preview)

```bash
soctra studio
# or custom bind/port without browser auto-open:
soctra studio --host 127.0.0.1 --port 8765 --no-browser
```

Opens `http://127.0.0.1:8765` bound strictly to localhost.

Workflow:
1. Upload an audio file (drag & drop or file picker; max 200 MB).
2. Choose language (`Auto-detect`, `English`, `Spanish`, `Arabic`, `Moroccan Darija`), Whisper model (`tiny`..`large-v3`), and Silero VAD.
3. Click **Generate Captions** and watch the discrete stage stepper.
4. Edit segments (text, timestamps, word chips, Split, Merge, Re-align).
5. Pick one of the 6 presets (`Classic`, `Bold TikTok`, `Word Highlight`, `Karaoke`, `Minimal Pro`, `Large Centered`) or customize font, colors, outline, shadow, position, background box, animation, and direction (`Auto`/`LTR`/`RTL`).
6. Choose a background (`Solid`, `Gradient`, `Image`, `Video`, or `Soctra Themes`: `Paper Grid`, `Dark Navy Grid`, `Dark IDE`, `Editorial Desk`).
7. Export with **Fast FFmpeg** (default, fast) or **Remotion Studio** (Mode 8 React component), then download the MP4.

### 2. CLI One-Shot

```bash
soctra voice-studio my_voice.mp3 \
  --language auto \
  --model small \
  --preset bold_tiktok \
  --bg-type gradient \
  --engine ffmpeg \
  --output output/voice_studio.mp4
```

Flags: `--language auto|en|es|ar|...`, `--model tiny|base|small|medium|large-v3`, `--preset classic|bold_tiktok|word_highlight|karaoke|minimal_pro|large_centered`, `--bg-type solid|gradient|soctra_theme`, `--engine ffmpeg|remotion|auto`, `--no-vad`, `--no-use-whisperx`, `--fps 30|60`, `--config soctra.toml`.

### 3. Python API

```python
from pathlib import Path
from soctra import VoiceStudioManager, render_voice_studio_video

mgr = VoiceStudioManager(cache_dir=Path(".soctra_cache"), output_dir=Path("output"), temp_dir=Path(".soctra_tmp"))
project = mgr.create_project_from_upload("recording.wav", Path("recording.wav").read_bytes())
project.style.preset = "bold_tiktok"
mgr.save_project_edits(project.project_id, style=project.style.to_dict())

# Direct synchronous call for scripts:
from soctra.voice_studio.transcribe_align import transcribe_and_align
res = transcribe_and_align(
    Path(project.audio.path),
    temp_dir=mgr.temp_dir,
    language="auto",
    model_size="small",
    vad_filter=True,
    use_whisperx=True,
)
project.segments = res["segments"]
project.words = res["words"]
project.detected_language = res["detected_language"]
project.rtl = res["rtl"]
mgr.save_project_edits(project.project_id, segments=[s.to_dict() for s in project.segments], style=project.style.to_dict())

render_voice_studio_video(project, Path("output/my_video.mp4"), engine="ffmpeg")
```

## Dependencies & Hardware

- Required Python packages (already in Soctra core): `faster-whisper`, `numpy`, `Pillow`.
- Optional: `whisperx>=3.3.0` (`pip install "soctra[align]"`) for forced alignment. Arabic/other languages not supported by WhisperX alignment models automatically fall back to `faster-whisper` word timestamps.
- System tools: `ffmpeg` (and `ffprobe`) for decoding non-WAV formats, waveform peaks, and FFmpeg MP4 rendering. Remotion engine requires `node`/`npx` and `video/node_modules`.
- CPU runs `int8` with `small` recommended; CUDA GPU runs `float16` with `medium`/`large-v3` recommended. First run downloads Whisper weights into the HuggingFace cache (`~/.cache/huggingface/hub` or `HF_HOME`).

## Arabic / Darija Notes & Limitations

- Darija (Moroccan Arabic) is transcribed using Whisper language code `ar`. Word choice follows the spoken dialect; spelling in Arabic script may vary. No translation occurs.
- RTL text direction is detected automatically (`ar`, `he`, `fa`, `ur`, and Arabic Unicode ranges) or can be forced via Direction = RTL.
- For FFmpeg rendering, fonts such as `Cairo` or `Arial` give the cleanest Arabic glyph shaping when installed on the OS. Remotion mode loads `Cairo` and `Noto Sans Arabic` via `@remotion/google-fonts` automatically.

See `docs/MODE8_VOICE_STUDIO.md` for full documentation and troubleshooting.
