# Spec 08: `cli` and `updater`

## Purpose
Provide a thin command-line interface for standalone use, testing, batch link processing, and `yt-dlp` version checking / self-updating.

## Inputs
- CLI arguments:
  - `soctra <url> [<url> ...]` — transcribe one or more links
  - `--config <path>` — path to `soctra.toml`
  - `--model <size>` — override Whisper model size
  - `--language <code>` — force spoken language
  - `--cookies <path>` — optional cookies file
  - `--output <dir>` — output directory
  - `--keep-audio` — keep temporary audio files
  - `--no-update-check` — skip startup `yt-dlp` version check
  - `soctra update-ytdlp` — update `yt-dlp` to the latest release

## Outputs
- Human-readable progress and summary output to stdout/stderr, plus generated `.txt`, `.md`, `.srt`, `.json` files.
- Exit code `0` if all jobs succeed, `1` if any job fails or arguments are invalid.
- `check_ytdlp_outdated(timeout: float = 3.0) -> str | None`:
  - Non-blocking/fast startup check comparing installed `yt-dlp --version` against latest PyPI/GitHub version; returns a friendly warning string if outdated, or `None` if current or offline.
- `update_ytdlp() -> tuple[bool, str]`:
  - Runs `yt-dlp -U` (falling back to `python -m pip install -U yt-dlp` if installed via pip) and returns `(success, message)`.

## Error Cases
- Offline during startup version check -> silently skip check (never block or fail transcription).
- Invalid CLI arguments or `ConfigError` -> print plain-language error and exit with code `1`.
- Update failure -> return `(False, plain-language error message)` and exit with code `1`.

## How It Will Be Tested
- Unit tests (`tests/test_cli_and_updater.py`) with mocked `subprocess.run`, network version lookup, and `transcribe_batch`:
  - `check_ytdlp_outdated` warns when installed version < latest, returns `None` when equal or offline.
  - `update_ytdlp` handles `yt-dlp -U` and pip fallback.
  - CLI parses single/multiple URLs, flags, and `update-ytdlp` subcommand, and returns proper exit codes.
