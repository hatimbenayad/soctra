# Spec 06: `exporters`

## Purpose
Format and write a `TranscriptResult` into all four required output formats: `.txt`, `.md`, `.srt`, and `.json`.

## Inputs
- `result: TranscriptResult`
- `output_dir: Path`

## Outputs
- `write_exports(result: TranscriptResult, output_dir: Path) -> dict[str, Path]`:
  - Creates `<output_dir>/<platform>_<video_id>.{txt,md,srt,json}` (and updates `result.output_files`).
  - **`.txt`**: Plain text with `[MM:SS]` or `[HH:MM:SS]` timestamps per segment.
  - **`.md`**: Markdown document with video metadata header (platform, ID, URL, language, source) and timestamped transcript lines.
  - **`.srt`**: Standard SubRip subtitle format (`1`, `HH:MM:SS,mmm --> HH:MM:SS,mmm`, text, blank line).
  - **`.json`**: Structured JSON with `platform`, `video_id`, `url`, `language`, `source`, `text`, and `segments` (`[{start, end, text}]`).

## Error Cases
- Unwritable `output_dir` -> raise `SoctraError` with plain-language filesystem error.

## How It Will Be Tested
- Unit tests (`tests/test_exporters.py`) using `tmp_path`:
  - Verify `.txt`, `.md`, `.srt`, and `.json` are created with valid formatting.
  - Verify SRT timestamp formatting (`00:01:05,250 --> 00:01:08,500`) including hours >= 1 and millisecond rounding.
  - Verify `.json` parses back to matching metadata and segments.
