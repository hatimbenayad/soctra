# Soctra Architecture & Design Decisions

This log records key technical choices made during the design and construction of Soctra, along with their rationale.

---

## D-001: Use `yt-dlp` for YouTube Captions (No Extra Transcript Library)
- **Choice**: Use `yt-dlp` (`--write-subs` / `--write-auto-subs` with `--skip-download`) to fetch existing YouTube captions instead of adding `youtube-transcript-api`.
- **Why**: `yt-dlp` is already required for Instagram, TikTok, X, and YouTube audio fallback. Using it for YouTube captions avoids an extra dependency. Because Soctra runs locally on a home connection, cloud-IP blocking issues affecting other libraries do not apply.

## D-002: Use `soctra.toml` for Configuration
- **Choice**: Store user configuration in `soctra.toml` using Python's standard-library `tomllib` (Python 3.11+).
- **Why**: Zero external dependencies, human-readable and easy to edit by hand, and native support in modern Python.

## D-003: Dual Interface — Importable Python Library + Thin CLI
- **Choice**: Build Soctra as an importable Python package (`soctra`) with a clean, UI-independent API (`transcribe`, `transcribe_batch`), plus a thin CLI (`soctra`) for standalone use, testing, and `yt-dlp` updates.
- **Why**: The larger private software imports Soctra directly without any CLI/terminal coupling, while the CLI enables standalone usage, manual testing, and running `soctra update-ytdlp`.

## D-004: Local Speech-to-Text with `faster-whisper` and Built-In Silero VAD
- **Choice**: Use `faster-whisper` with `vad_filter=True`, defaulting to `model="small"`, `device="cpu"`, and `compute_type="int8"`.
- **Why**: Free, open-source, runs locally on CPU with good speed/accuracy trade-off (`int8` quantization on CPU), and `vad_filter=True` prevents hallucinated text on silence or music-only segments.

## D-005: Audio Normalization via `ffmpeg` to 16 kHz Mono PCM WAV
- **Choice**: Convert downloaded audio to 16 kHz, mono, 16-bit PCM `.wav` using `ffmpeg` before passing it to `faster-whisper`.
- **Why**: Social platforms serve varied container/codec formats (`.m4a`, `.webm`, `.mp4` audio, `.opus`). Standardizing to 16 kHz mono WAV guarantees deterministic input for `faster-whisper`.

## D-006: Cache Keyed by `(platform, video_id)`
- **Choice**: Store cached transcripts under `<cache_dir>/<platform>/<video_id>/transcript.json` (plus exported `.txt`, `.md`, `.srt`).
- **Why**: Video IDs are only guaranteed unique within a platform. Keying by `(platform, video_id)` prevents collisions across platforms while ensuring the same video is never downloaded or transcribed twice—even if shared with different tracking query parameters.

## D-007: Sequential Background Worker Queue with Progress Callbacks
- **Choice**: Process queued jobs in a background worker thread (`queue.Queue`) with thread-safe status/progress callbacks, defaulting to sequential transcription on CPU.
- **Why**: CPU transcription is compute-bound; running multiple `faster-whisper` instances concurrently on CPU causes memory thrashing and slower throughput. A background worker thread keeps the caller non-blocking while processing jobs reliably in order.

## D-008: Plain-Language Error Hierarchy (`SoctraError`)
- **Choice**: Define explicit exception subclasses (`UnsupportedURLError`, `PrivateVideoError`, `VideoNotFoundError`, `NoSpeechError`, `NetworkError`, `ToolMissingError`, `CookiesRequiredError`, `ConfigError`) that carry plain-language messages.
- **Why**: Both the parent software and CLI can handle failures cleanly without raw stack traces or crashes, and batch jobs can record per-item errors without aborting the queue.

## D-009: Load Prepared 16 kHz Mono WAV via `wave` + `numpy` for `faster-whisper`
- **Choice**: Read the `ffmpeg`-converted 16 kHz mono 16-bit PCM `.wav` using Python's standard-library `wave` + `numpy` into a `float32` array before calling `WhisperModel.transcribe`.
- **Why**: `faster-whisper 1.2.1` calls `av.open(..., metadata_errors="ignore")`, which raises `TypeError` with `av >= 19`. Passing a `float32` NumPy array bypasses `av.open` completely while keeping `ffmpeg` as the single audio decoder.
