# Spec 32 — Reference Video Forensics & `VIDEO.md` Parser (`soctra.ref_analysis`)

## Goal
Automate visual-inspiration analysis (`specs/18-visual-inspiration.md`) by integrating `JuneYaooo/rea-video`'s open `VIDEO.md` format into Soctra: parse shot boundaries, production methods (`coded`, `filmed`, `ai`, `mixed`), OCR text, and pacing metrics, and map them to the closest Soctra rendering mode.

## Design
- Module: `soctra/ref_analysis.py`
- Dataclasses:
  - `RefShot(index, start, end, duration, method, description, ocr_text)`
  - `RefVideoReport(source, total_duration, shot_count, avg_shot_duration, min_shot_duration, max_shot_duration, methods, shots, suggested_mode, raw_markdown)`
- Functions:
  - `parse_video_md(content: str, *, source: str = "") -> RefVideoReport`
    - Pure-Python parser for `VIDEO.md` breakdowns (supports `MM:SS-MM:SS` and `Xs-Ys` shot ranges, method tags, and OCR lines).
    - Computes pacing stats (`avg_shot_duration`, `min_shot_duration`, `max_shot_duration`) and suggests the closest Soctra mode (`mode5`, `apple`, `style2`, `paper`, or `mode3`).
  - `analyze_reference_video(path: Path, *, output_dir=None, binary=None, timeout_sec=300.0) -> RefVideoReport`
    - If `path` is already a `.md` (`VIDEO.md`) file, parses it offline with zero external tools.
    - Otherwise invokes `rea-video` safely via `subprocess.run(..., shell=False, timeout=timeout_sec)`, raising `ToolMissingError` with isolated install guidance if missing.
- CLI: `soctra analyze-ref <video_or_videomd>` outputs structured pacing metrics and suggested mode.
- Copyright guardrail: Extracts structural timing, pacing, and production-method metadata only—never copies footage, audio, or phrasing into Soctra scripts.
