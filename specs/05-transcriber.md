# Spec 05: `transcriber`

## Purpose
Run local speech-to-text on prepared 16 kHz mono WAV audio using `faster-whisper` with built-in voice activity detection (`vad_filter=True`).

## Inputs
- `audio_path: Path`
- `model_size: str = "small"`
- `device: str = "cpu"`
- `compute_type: str = "int8"`
- `language: str | None = None` (`None` = auto-detect)
- `vad_filter: bool = True`

## Outputs
- `transcribe_audio(...) -> tuple[list[Segment], str]`:
  - Returns `(segments, detected_language)` where each `Segment` has `start`, `end`, and stripped `text`.
  - Lazily loads and caches the `WhisperModel` instance per `(model_size, device, compute_type)` to avoid reloading on batch jobs.

## Error Cases
- `faster-whisper` package not installed -> raise `ToolMissingError("faster-whisper is not installed. Install with: pip install faster-whisper")`.
- `audio_path` missing or unreadable -> raise `SoctraError`.
- Transcription produces zero non-empty segments (e.g., silence or music-only video filtered by VAD) -> raise `NoSpeechError("No speech detected in this video (it may be silent or music-only).")`.

## How It Will Be Tested
- Unit tests (`tests/test_transcriber.py`) using a fake/mocked `WhisperModel`:
  - Passes `vad_filter=True` and `language` (or `None`) to `model.transcribe`.
  - Normalizes segment timestamps and strips whitespace.
  - Empty segment iterator (music-only/silence) raises `NoSpeechError`.
  - Model instance is reused across consecutive calls with the same configuration.
