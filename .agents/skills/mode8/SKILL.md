---
name: mode8
description: Create a Soctra Mode 8 (Voice Studio — Audio-to-Video) vertical 1080x1920 video OR direct any Soctra visual mode (Default, Modes 2, 5, 6, 7) from the user's OWN voice recording, using faster-whisper + optional WhisperX alignment, Arabic/RTL BiDi support, and an interactive local Studio UI. Never re-synthesize the user's voice with TTS.
---

# Mode 8 — Voice Studio (Audio-to-Video & Real-Voice Multi-Scene Bridge)

Mode 8 is **audio-to-video**: the user supplies **their own voice recording** (`.mp3`, `.wav`, `.m4a`, `.aac`, `.flac`) instead of synthesizing a voice with Kokoro TTS.

## Non-negotiable Rules

1. **Preserve the user's original recording.** The exact uploaded/recorded audio file is muxed (or speech-duck mixed with CC0 SFX in multi-scene modes) into the final MP4. **NEVER** replace the user's voice with Kokoro TTS.
2. **Preserve spoken words verbatim.** Transcription never translates and never rewrites the user's spoken words.
3. **Real discrete stages only** in Voice Studio (`loading_audio`, `transcribing`, `aligning_words`, `preparing_captions`, `ready`, `preparing_render`, `rendering_video`, `encoding_mp4`, `done`) — never fake progress percentages.
4. **Human approval before publishing.** Always show the rendered `.mp4` (and check frames for multi-scene renders) before publishing.
5. **Honest engine reporting.** If `whisperx` is not installed or does not support a language, fall back automatically to `faster-whisper` native `word_timestamps=True` and surface `alignment_warning`.

---

## Workflow A: AI-Directed Multi-Scene Video from Your Own Voice (`Default`, `Mode 2`, `Mode 5`, `Mode 6`, `Mode 7`)

Use this workflow whenever the user gives you **their voice recording + a subject** (and optionally a style such as `default`, `style2`, `mode5`/`desk`, `mode6`/`visual`, `mode7`/`creator`) and wants a full multi-scene animated Reel synced to their real voice!

### Step 1: Analyze the User's Voice to JSON Timestamps

From CLI or Python:

```bash
soctra voice-analyze path/to/my_voice.mp3 --language ar-MA --model small --out output/recording.timing.json
```

Or in Python:

```python
from pathlib import Path
from soctra import voice_result_from_recording, build_video_from_recording, ScriptScene

voice = voice_result_from_recording(
    Path("path/to/my_voice.mp3"),
    language="ar-MA",      # "auto", "en", "es", "ar", "ar-MA", ...
    model_size="small",    # use "medium"/"large-v3" for Darija if available
    output_dir=Path("output/demo"),
    stem="my_reel",
)
```

Read `voice.segments` / `voice.words` (or the JSON output) carefully. For Darija or noisy audio, ask the user (or apply corrections via `edited_segments=...`) if any dialect words need fixing before rendering.

### Step 2: Storyboard Multi-Scene Visuals to Match What They Said

Author `ScriptScene`s (with `narration` matching each portion of their transcript, OR `SceneSpec`s with exact `start`/`end` timestamps) using any Soctra mode (`default`, `style2`, `mode5`, `mode6`, `mode7`).

- For `mode7` (`creator`), set `avatar_pose`, `highlight_lines`, `insert_lines`, `code_annotations`, etc., just like Kokoro-voiced Mode 7 — the Mode 7 presenter head still lip-syncs directly to your real recording's `words`!
- Arabic / Darija captions in **Default, Mode 2, Mode 5, Mode 6, and Mode 7** automatically switch to RTL-safe BiDi layout (`Cairo` font, `dir="rtl"`, inline spans) when Arabic characters are present.

### Step 3: Build Video Without Kokoro TTS

```python
scenes = [
    ScriptScene(
        type="creator_meme_hook",
        title="Wait — don't ship raw API keys",
        narration="Hello everyone today we stop shipping keys",
        avatar_pose="shocked",
        stamp_text="STOP",
    ),
    ScriptScene(
        type="creator_code_walkthrough",
        title="Load from env instead",
        narration="Always load secrets from your environment file",
        code="import os\nkey = os.environ['API_KEY']",
        language="config.py",
        highlight_lines=[2],
        avatar_pose="pointing_one",
    ),
]

result = build_video_from_recording(
    title="Stop shipping keys",
    scenes=scenes,                  # ScriptScene or explicit SceneSpec list
    caption="Built with my real voice",
    output_dir=Path("output/demo"),
    voice_result=voice,             # or pass audio_path=Path("my_voice.mp3") directly
    stem="my_reel",
    theme_mode="mode7",             # default | style2 | mode5 | mode6 | mode7
)
```

`build_video_from_recording(...)` aligns all scenes to the user's real voice timeline, stages original audio with speech-ducked CC0 SFX, renders 1080×1920 Remotion video, extracts 0.5 s check frames, verifies motion QA, and pauses with `approved=False` for human review.

---

## Workflow B: Captions-Only Voice Studio (`soctra studio` / `soctra voice-studio`)

Use this when the user wants animated captions + a single clean background (`Solid`, `Gradient`, uploaded `Image`/`Video`, or `Soctra Themes`) with interactive word-by-word editing:

### 1. Interactive Studio UI
```bash
soctra studio
# or without auto-opening a browser:
soctra studio --host 127.0.0.1 --port 8765 --no-browser
```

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

### 3. Python API (Captions-Only Studio Project)
```python
from pathlib import Path
from soctra import VoiceStudioManager, render_voice_studio_video
from soctra.voice_studio.transcribe_align import transcribe_and_align

mgr = VoiceStudioManager(cache_dir=Path(".soctra_cache"), output_dir=Path("output"), temp_dir=Path(".soctra_tmp"))
project = mgr.create_project_from_upload("recording.wav", Path("recording.wav").read_bytes())
project.style.preset = "bold_tiktok"
res = transcribe_and_align(Path(project.audio.path), temp_dir=mgr.temp_dir, language="auto", model_size="small")
project.segments, project.words = res["segments"], res["words"]
project.detected_language, project.rtl = res["detected_language"], res["rtl"]
mgr.save_project_edits(
    project.project_id,
    segments=[s.to_dict() for s in project.segments],
    style=project.style.to_dict(),
)
render_voice_studio_video(project, Path("output/my_video.mp4"), engine="ffmpeg")
```

## Dependencies, Hardware & Arabic / Darija Notes

- Required Python packages (in core): `faster-whisper`, `numpy`, `Pillow`. Optional WhisperX: `pip install "soctra[align]"`.
- Arabic/Darija: `ar-MA` normalizes to Whisper `ar` with `rtl=True`. Spoken words are preserved verbatim. Explicit `ar-MA` is recommended over `auto` for dialect recordings; inspect transcripts before final export.

See `docs/MODE8_VOICE_STUDIO.md` for full documentation and troubleshooting.
