# Spec 13: `pipeline` — Script-to-Video Orchestrator & Human Approval Gate (Part 4)

## Branch
`feat/content-pipeline` → `develop`

## Purpose
Orchestrate the end-to-end local video creation pipeline in a background job: take an original scene script (list of `ScriptScene`), synthesize Kokoro voiceover + word-by-word timing (`soctra.voice`), map each scene's start/end timestamps to the voice, render the 1080×1920 Remotion video (`soctra.video`), extract sample check frames via `ffmpeg` for readability inspection, and pause at a mandatory **human approval gate** before any publishing step.

## Inputs
- `title: str`
- `scenes: list[ScriptScene]` where each `ScriptScene` has `narration: str` plus visual props (`type`, `title`, `body`/`code`/`headers`/`rows`/`badge`)
- `caption: str` (proposed TikTok post caption)
- `output_dir: Path`, `stem: str`
- Optional `theme_mode: "dark" | "light"` (default `"dark"`), `config: SoctraConfig | None`, `on_progress: Callable[[PipelineStatus], None] | None`

## Outputs
- `soctra/pipeline.py`:
  - `ScriptScene` dataclass
  - `PipelineResult(video_path: Path, voice_result: VoiceResult, check_frames: list[Path], caption: str, approved: bool)`
  - `PipelineStatus(stage: str, progress: float, message: str, result: PipelineResult | None, error: str | None)`
  - `build_video_from_script(...) -> PipelineResult`:
    1. Synthesizes voiceover (`synthesize_voice([s.narration for s in scenes])`) so voice + word timings are generated first.
    2. Aligns each `SceneSpec` to its corresponding `VoiceSegment.start` / `VoiceSegment.end`.
    3. Renders the 1080×1920 `.mp4` (`render_video(...)`).
    4. Extracts 1 frame per scene midpoint via `ffmpeg` into `<output_dir>/<stem>_frames/` for frame-by-frame readability inspection.
    5. Returns `PipelineResult` with `approved=False` (never auto-publishes).
  - `run_pipeline_background(...) -> Thread` / `Future`: runs `build_video_from_script` in a background worker thread with progress callbacks.

## Error Cases
- Empty `scenes` or any scene with empty `narration` -> raise `SoctraError`.
- Voice synthesis or Remotion render failure -> propagate `SoctraError` (or capture into `PipelineStatus.error` in background mode).
- `ffmpeg` missing when extracting check frames -> raise `ToolMissingError`.

## How It Will Be Tested
- Unit tests (`tests/test_pipeline.py`) with mocked `synthesize_voice`, `render_video`, and `ffmpeg` frame extraction:
  - Voiceover runs first; scene `start`/`end` timestamps match `VoiceResult.segments`.
  - `PipelineResult.approved` is always `False` by default (never auto-publishes).
  - Background runner emits stage progress updates (`synthesizing_voice`, `rendering_video`, `extracting_frames`, `awaiting_approval`) and isolates errors.
