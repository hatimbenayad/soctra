# Spec 01: `config` and `models`

## Purpose
Provide validated configuration loading from `soctra.toml` (with sensible defaults) and define the core data structures and plain-language exception hierarchy shared across all Soctra units.

## Inputs
- Optional path to a TOML config file (default: `./soctra.toml` if present, else built-in defaults).
- Optional runtime overrides (e.g., `model_size`, `language`, `cookies_file`, `keep_audio`, `output_dir`, `cache_dir`).

## Outputs
- `SoctraConfig` dataclass:
  - `model_size: str = "small"` (valid Whisper sizes: `tiny`, `base`, `small`, `medium`, `large-v2`, `large-v3`, `turbo`, or `.en` variants)
  - `device: str = "cpu"`
  - `compute_type: str = "int8"`
  - `language: str | None = None` (`None` = auto-detect)
  - `vad_filter: bool = True`
  - `cookies_file: Path | None = None`
  - `cache_dir: Path = Path(".soctra_cache")`
  - `output_dir: Path = Path("output")`
  - `temp_dir: Path = Path(".soctra_tmp")`
  - `keep_audio: bool = False`
  - `check_ytdlp_updates: bool = True`
- Core data models:
  - `VideoRef(platform: str, video_id: str, url: str)`
  - `Segment(start: float, end: float, text: str)`
  - `TranscriptResult(video: VideoRef, language: str, source: str, segments: list[Segment], text: str, cached: bool, output_files: dict[str, Path])`
  - `JobStatus(job_id: str, url: str, state: str, progress: float, message: str, result: TranscriptResult | None, error: str | None)`
- Exception hierarchy rooted at `SoctraError(Exception)`:
  - `ConfigError`
  - `UnsupportedURLError`
  - `PrivateVideoError`
  - `VideoNotFoundError`
  - `CookiesRequiredError`
  - `NoSpeechError`
  - `NetworkError`
  - `ToolMissingError`

## Error Cases
- Malformed TOML syntax in `soctra.toml` -> raise `ConfigError` with file path and parse error details.
- Unknown or invalid `model_size` -> raise `ConfigError` listing valid model sizes.
- Configured `cookies_file` path does not exist -> raise `ConfigError` with plain-language message.
- Invalid `language` type (e.g., non-string, empty string) -> raise `ConfigError`.

## How It Will Be Tested
- Unit tests (`tests/test_config.py`):
  - Default config loads cleanly when no `soctra.toml` exists.
  - Valid `soctra.toml` overrides defaults properly.
  - Runtime overrides take precedence over `soctra.toml`.
  - Invalid TOML, invalid `model_size`, and missing `cookies_file` raise `ConfigError`.
  - `Segment` and `TranscriptResult` serialize/deserialize cleanly.
