# Spec 04: `media`

## Purpose
Acquire audio (and YouTube captions when available) using `yt-dlp`, convert audio to 16 kHz mono WAV via `ffmpeg`, map platform/network errors to plain-language `SoctraError`s, and clean up temporary files.

## Inputs
- `video: VideoRef`
- `temp_dir: Path`
- `language: str | None = None` (preferred caption language when fetching YouTube captions)
- `cookies_file: Path | None = None` (optional; only used if provided, never required by default)
- `keep_audio: bool = False`

## Outputs
- `fetch_youtube_captions(video: VideoRef, temp_dir: Path, language: str | None = None, cookies_file: Path | None = None) -> tuple[list[Segment], str] | None`:
  - Uses `yt-dlp --skip-download --write-subs --write-auto-subs --sub-format vtt` to check for and download existing captions.
  - Parses `.vtt` into deduplicated `list[Segment]` and detected language code.
  - Returns `None` if no captions are available (signaling fallback to audio STT).
- `download_and_prepare_audio(video: VideoRef, temp_dir: Path, cookies_file: Path | None = None) -> Path`:
  - Downloads audio-only stream via `yt-dlp -f bestaudio/best -x` (never downloads full video).
  - Converts downloaded audio to 16 kHz, mono, 16-bit PCM `.wav` via `ffmpeg`.
  - Returns path to the prepared `.wav` file.
- `cleanup_temp_files(paths: list[Path], keep_audio: bool) -> None`:
  - Deletes temporary downloaded/converted audio files unless `keep_audio=True`.

## Error Cases
- `yt-dlp` or `ffmpeg` executable not found on `PATH` -> raise `ToolMissingError` with single-command install instructions.
- Private account / login required / rate-limited without cookies -> raise `PrivateVideoError` or `CookiesRequiredError` (mentioning optional cookies file with throwaway-account warning if public video requires auth).
- Deleted / unavailable / removed video -> raise `VideoNotFoundError`.
- Network timeout / DNS / connection failure -> raise `NetworkError`.
- Video has no audio stream (e.g., image post on Instagram) -> raise `NoSpeechError("This post does not contain an audio stream.")`.

## How It Will Be Tested
- Unit tests (`tests/test_media.py`) with mocked `subprocess.run` and `shutil.which`:
  - Missing `yt-dlp` or `ffmpeg` raises `ToolMissingError`.
  - YouTube VTT parser extracts clean, deduplicated segments and timestamps, and returns `None` when no `.vtt` is produced.
  - `yt-dlp` stderr patterns map accurately to `PrivateVideoError`, `VideoNotFoundError`, `CookiesRequiredError`, `NetworkError`, and `NoSpeechError`.
  - `download_and_prepare_audio` invokes `yt-dlp` (audio-only) and `ffmpeg` (`-ar 16000 -ac 1`).
  - `cleanup_temp_files` deletes files when `keep_audio=False` and preserves them when `keep_audio=True`.
