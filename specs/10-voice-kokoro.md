# Spec 10: `voice` — Local TTS with Kokoro-82M (Part 1)

## Branch
`feat/voice-kokoro` → `develop`

## Purpose
Generate local, 100% free, commercially usable voiceover audio (`.wav`) plus **per-sentence and word-by-word timestamps** using `Kokoro-82M` (Apache 2.0) on CPU, so downstream Remotion/Blender scenes and word-highlighted TikTok captions sync directly to the voice.

## Inputs
- `scenes: list[str]` (or `text: str` split into sentences/scenes) — Original script lines/scenes to synthesize.
- `[voice]` table in `soctra.toml`:
  - `lang: str = "a"` (default American English; accepts `"a"`, `"en"`, `"en-us"`, `"b"`, `"en-gb"`, `"fr"`, `"es"`, etc.)
  - `name: str = "af_heart"` (default English voice)
  - `speed: float = 1.0` (must be `0.5 <= speed <= 2.0`)
- `output_dir: Path` and `stem: str` (e.g. `"voiceover"`)

## Outputs
- `WordTiming(word: str, start: float, end: float)`
- `VoiceSegment(index: int, text: str, start: float, end: float, duration: float, words: list[WordTiming])`
- `VoiceResult(audio_path: Path, sample_rate: int, total_duration: float, language: str, voice: str, segments: list[VoiceSegment], words: list[WordTiming], timing_json_path: Path)`
  - Writes a combined 24 kHz mono 16-bit PCM `.wav` file (`<output_dir>/<stem>.wav`).
  - Writes `<output_dir>/<stem>.timing.json` containing `total_duration`, `voice`, `language`, `segments`, and flat `words` (`[{word, start, end}]`) for word-by-word caption highlighting.
- **Word-by-word timing strategy**:
  - If Kokoro yields word/token timestamps, use them directly; otherwise, automatically run Soctra's local `faster-whisper` (`word_timestamps=True`, resampled to 16 kHz in memory) on the generated audio to extract word-by-word timestamps.
- Clean public Python API: `synthesize_voice(scenes_or_text, config=..., output_dir=..., stem=...) -> VoiceResult`.

## Error Cases
- Empty text or empty scene list -> raise `SoctraError("Cannot generate voiceover from empty script.")`.
- `kokoro` (or `soundfile`) not installed -> raise `ToolMissingError` with single-command install instructions.
- Invalid `[voice]` `speed` (`< 0.5` or `> 2.0`) or empty/unknown `lang` -> raise `ConfigError`.
- Synthesis produces zero audio samples -> raise `SoctraError("Kokoro produced empty audio.")`.

## How It Will Be Tested
- **Unit tests (`tests/test_voice.py`)** using a mocked Kokoro pipeline and mocked word-timestamp fallback:
  - Sentences/scenes concatenate into one 24 kHz `.wav` with accurate cumulative `start`/`end`/`duration`.
  - Word-by-word timestamps are populated (both native-if-present and `faster-whisper` fallback paths) and written to `<stem>.timing.json`.
  - `[voice]` table in `soctra.toml` loads `lang`, `name`, `speed` and rejects invalid values with `ConfigError`.
  - Empty input raises `SoctraError`; missing `kokoro` raises `ToolMissingError`.
- **Required Live Verification (before merging to `develop`)**:
  - Install `kokoro` locally, synthesize a real 2-sentence English sample `.wav` + `.timing.json`, verify word-by-word timestamps are populated, and provide the `.wav` path for the user to listen to and approve before merging.
