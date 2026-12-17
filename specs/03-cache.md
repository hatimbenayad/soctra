# Spec 03: `cache`

## Purpose
Persist and retrieve transcription results keyed by `(platform, video_id)` so the same video is never downloaded or transcribed twice.

## Inputs
- `cache_dir: Path`
- `video: VideoRef`
- `result: TranscriptResult` (when storing)

## Outputs
- `get(video: VideoRef) -> TranscriptResult | None`: Returns cached `TranscriptResult` (with `cached=True`) if a valid cache entry exists, otherwise `None`.
- `put(result: TranscriptResult) -> Path`: Atomically writes `transcript.json` into `<cache_dir>/<platform>/<video_id>/transcript.json` and returns the path.
- `invalidate(video: VideoRef) -> bool`: Removes the cache entry if present.

## Error Cases
- Corrupted or unreadable `transcript.json` in cache -> treat as cache miss (`None`) rather than crashing, so the video can be re-processed cleanly.
- Unwritable `cache_dir` -> raise `SoctraError` with a plain-language filesystem permissions message.

## How It Will Be Tested
- Unit tests (`tests/test_cache.py`) using `tmp_path`:
  - `get` returns `None` on empty cache.
  - `put` followed by `get` returns an identical `TranscriptResult` with `cached=True`.
  - Different platforms with the same `video_id` do not collide.
  - Corrupted JSON file in cache gracefully returns `None`.
  - `invalidate` removes entry and subsequent `get` returns `None`.
