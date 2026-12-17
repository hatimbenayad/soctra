# Changelog

## 0.1.0 (2026-12-17)
- Initial release of Soctra following AI-DLC + SDD methodology (`/specs/` and `DECISIONS.md`).
- Added `config` and `models` (`soctra.toml` support, `SoctraError` hierarchy).
- Added `url_parser` for YouTube, Instagram, TikTok, and X video links.
- Added `(platform, video_id)` file cache (`TranscriptCache`).
- Added `media` pipeline (`yt-dlp` YouTube captions-first, audio-only download, `ffmpeg` 16 kHz mono WAV conversion, temp cleanup).
- Added `transcriber` (`faster-whisper` local CPU inference with `vad_filter=True`).
- Added `exporters` (`.txt`, `.md`, `.srt`, `.json`).
- Added `TranscriptQueue`, `transcribe`, and `transcribe_batch` public API.
- Added `cli` (`soctra`) and `updater` (`soctra update-ytdlp` + startup version check).
