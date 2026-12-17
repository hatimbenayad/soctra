# Spec 07: `queue_worker` and `api`

## Purpose
Provide the clean, UI-independent Python API for the parent software (`transcribe`, `transcribe_batch`) and a background job queue with progress reporting for multi-link CPU transcription.

## Inputs
- `url: str` (for `transcribe`) or `urls: list[str]` (for `transcribe_batch`)
- Optional `config: SoctraConfig | None = None` (or `config_path: Path | None = None`)
- Optional `on_progress: Callable[[JobStatus], None] | None = None`

## Outputs
- `transcribe(url: str, config: SoctraConfig | None = None, on_progress: Callable[[JobStatus], None] | None = None) -> TranscriptResult`:
  - Runs the full pipeline: parse URL -> check cache -> (YouTube: try captions -> fallback to audio + STT) or (IG/TikTok/X: audio + STT) -> write exports -> store in cache -> clean up temp audio -> return `TranscriptResult`.
- `transcribe_batch(urls: list[str], config: SoctraConfig | None = None, on_progress: Callable[[JobStatus], None] | None = None) -> list[JobStatus]`:
  - Enqueues all URLs onto a background worker queue (`queue.Queue` + worker `Thread`).
  - Emits `JobStatus` updates (`queued`, `fetching_captions`, `downloading`, `transcribing`, `exporting`, `cached`, `done`, `failed`).
  - Isolates per-job failures so one bad/private link does not stop remaining jobs.
- `TranscriptQueue` class for non-blocking background submission (`submit`, `submit_many`, `wait_all`, `shutdown`).

## Error Cases
- In `transcribe()`: raises `SoctraError` subclass on failure (after temp cleanup).
- In `transcribe_batch()` / `TranscriptQueue`: captures `SoctraError` (and unexpected exceptions wrapped as plain-language `SoctraError`) into `JobStatus.error` and sets `state="failed"`.

## How It Will Be Tested
- Unit tests (`tests/test_api_and_queue.py`) with mocked `media` and `transcriber`:
  - `transcribe()` uses YouTube captions when available and skips `transcriber`.
  - `transcribe()` falls back to `transcriber` when YouTube captions return `None`.
  - `transcribe()` returns cached result on second call without re-downloading or re-transcribing.
  - `transcribe_batch()` processes multiple URLs in background queue, fires progress callbacks, and isolates a failing URL from succeeding ones.
