# Spec 15: `video_3d` — Optional Blender 3D Style Integration (Part 6)

## Branch
`feat/video-blender-3d` → `develop`

## Purpose
Support an optional 3D visual style alongside the 2D Remotion style: take a rendered 3D clip (or frame sequence) created via Hatim's Blender MCP and combine it with Kokoro voiceover audio and synced word-by-word captions (burned in as `.ass` subtitles via `ffmpeg` or composited as a `1080×1920` 9:16 vertical `.mp4`).

## Inputs
- `clip_or_frames: Path` — Either a rendered `.mp4`/`.mov` clip from Blender MCP or a directory of rendered `.png` frames (`frame_0001.png`, ...).
- `voice_result: VoiceResult` (from `soctra.voice.synthesize_voice`) — 24 kHz `.wav` + `.timing.json` with word-by-word timestamps.
- `output_path: Path` — Final `1080×1920` `.mp4` output path.
- Optional `fps: int = 30`, `burn_captions: bool = True`.

## Outputs
- `soctra/video_3d.py`:
  - `generate_word_highlight_ass(words: list[WordTiming], ass_path: Path) -> Path`: generates an `.ass` subtitle file with word-by-word karaoke/highlight styling (`\kf` / active color) positioned in the TikTok-safe lower-third zone.
  - `render_blender_3d_video(clip_or_frames: Path, voice_result: VoiceResult, output_path: Path, fps: int = 30, burn_captions: bool = True) -> Path`:
    - Scales/crops/pads the Blender clip or PNG frame sequence to `1080×1920` (9:16).
    - Muxes Kokoro `.wav` audio, trims/loops to `voice_result.total_duration`, and burns in word-highlighted `.ass` captions via `ffmpeg`.
    - Cleans up temporary `.ass` file.

## Error Cases
- `ffmpeg` not found on `PATH` -> raise `ToolMissingError`.
- `clip_or_frames` does not exist, or frame directory contains zero `.png` files -> raise `SoctraError`.
- Missing `voice_result.audio_path` -> raise `SoctraError`.
- `ffmpeg` exits non-zero -> raise `SoctraError` with plain-language message.

## How It Will Be Tested
- Unit tests (`tests/test_video_3d.py`) with mocked `subprocess.run` and `shutil.which`:
  - `generate_word_highlight_ass` produces valid ASS events with `1080x1920` `PlayResX`/`PlayResY` and word-by-word `\k` timings.
  - `render_blender_3d_video` handles both single video clip input and PNG frame directory input, invokes `ffmpeg` with `1080:1920` scaling and audio muxing, and cleans up temp `.ass` files.
  - Missing `ffmpeg`, missing input clip, or empty frame directory raises `ToolMissingError` / `SoctraError`.
