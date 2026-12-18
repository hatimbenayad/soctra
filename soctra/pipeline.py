from __future__ import annotations

import threading
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from soctra.config import load_config
from soctra.models import SoctraConfig, SoctraError, VoiceResult
from soctra.motion_check import extract_interval_frames, verify_rendered_motion
from soctra.video import SceneSpec, render_video
from soctra.voice import synthesize_voice


@dataclass
class ScriptScene:
    """Authoring unit pairing spoken narration with a Remotion visual scene."""

    type: str
    title: str
    narration: str
    icon: str | None = None
    body: list[str] = field(default_factory=list)
    code: str | None = None
    language: str | None = None
    command: str | None = None
    output: list[str] = field(default_factory=list)
    headers: list[str] = field(default_factory=list)
    rows: list[list[str]] = field(default_factory=list)
    badge: str | None = None
    steps: list[str] = field(default_factory=list)
    step_icons: list[str] = field(default_factory=list)
    stats: list[dict[str, Any]] = field(default_factory=list)
    number: float | int | None = None
    prefix: str | None = None
    suffix: str | None = None
    bars: list[dict[str, Any]] = field(default_factory=list)
    before: list[str] = field(default_factory=list)
    after: list[str] = field(default_factory=list)
    tiles: list[dict[str, str]] = field(default_factory=list)
    quote_author: str | None = None
    ghost: str | None = None
    invert: bool = False
    illustration_id: str | None = None
    illustration_animation: str | None = None


@dataclass
class PipelineResult:
    """Finished video artifacts awaiting explicit human approval before publishing."""

    video_path: Path
    voice_result: VoiceResult
    check_frames: list[Path]
    caption: str
    approved: bool = False


@dataclass
class PipelineStatus:
    """Progress snapshot for the script-to-video pipeline."""

    stage: str  # synthesizing_voice, rendering_video, extracting_frames, awaiting_approval, failed
    progress: float
    message: str
    result: PipelineResult | None = None
    error: str | None = None


PipelineCallback = Callable[[PipelineStatus], None]


def _emit(
    cb: PipelineCallback | None,
    stage: str,
    progress: float,
    message: str,
    result: PipelineResult | None = None,
    error: str | None = None,
) -> PipelineStatus:
    status = PipelineStatus(stage=stage, progress=progress, message=message, result=result, error=error)
    if cb is not None:
        cb(status)
    return status


def build_video_from_script(
    title: str,
    scenes: list[ScriptScene],
    caption: str,
    output_dir: Path,
    stem: str = "short",
    theme_mode: str = "paper",
    config: SoctraConfig | None = None,
    on_progress: PipelineCallback | None = None,
    verify_motion: bool = True,
    illustration_family: str | None = None,
    allow_mixed_families: bool = False,
) -> PipelineResult:
    """Run voice -> scene timing -> Remotion render + SFX -> 0.5s motion check, pausing for approval."""
    if not scenes:
        raise SoctraError("Cannot build video from an empty scene list.")
    for idx, s in enumerate(scenes):
        if not s.narration or not s.narration.strip():
            raise SoctraError(f"Scene {idx + 1} has empty narration.")

    cfg = config or load_config()
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    _emit(on_progress, "synthesizing_voice", 0.2, "Generating Kokoro voiceover and word timings")
    voice_result = synthesize_voice(
        [s.narration for s in scenes],
        config=cfg,
        output_dir=out_dir,
        stem=stem,
    )

    scene_specs: list[SceneSpec] = []
    for scene, seg in zip(scenes, voice_result.segments):
        scene_specs.append(
            SceneSpec(
                type=scene.type,
                title=scene.title,
                start=seg.start,
                end=seg.end,
                icon=scene.icon,
                body=scene.body,
                code=scene.code,
                language=scene.language,
                command=scene.command,
                output=scene.output,
                headers=scene.headers,
                rows=scene.rows,
                badge=scene.badge,
                steps=scene.steps,
                step_icons=scene.step_icons,
                stats=scene.stats,
                number=scene.number,
                prefix=scene.prefix,
                suffix=scene.suffix,
                bars=scene.bars,
                before=scene.before,
                after=scene.after,
                tiles=scene.tiles,
                quote_author=scene.quote_author,
                ghost=scene.ghost,
                invert=scene.invert,
                illustration_id=scene.illustration_id,
                illustration_animation=scene.illustration_animation,
            )
        )

    _emit(on_progress, "rendering_video", 0.55, "Rendering 1080x1920 Remotion video with SFX")
    video_path = render_video(
        scene_specs,
        voice_result,
        out_dir / f"{stem}.mp4",
        title=title,
        theme_mode=theme_mode,
        config=cfg,
        enforce_motion_rules=verify_motion,
        illustration_family=illustration_family,
        allow_mixed_families=allow_mixed_families,
    )

    _emit(on_progress, "extracting_frames", 0.85, "Extracting 0.5s check frames and verifying motion")
    check_frames = extract_interval_frames(video_path, out_dir / f"{stem}_frames", interval_sec=0.5)
    if verify_motion:
        verify_rendered_motion(check_frames)

    result = PipelineResult(
        video_path=video_path,
        voice_result=voice_result,
        check_frames=check_frames,
        caption=caption,
        approved=False,
    )
    _emit(on_progress, "awaiting_approval", 1.0, "Ready for human review and approval", result=result)
    return result


def run_pipeline_background(
    title: str,
    scenes: list[ScriptScene],
    caption: str,
    output_dir: Path,
    stem: str = "short",
    theme_mode: str = "paper",
    config: SoctraConfig | None = None,
    on_progress: PipelineCallback | None = None,
) -> tuple[threading.Thread, dict[str, Any]]:
    """Run build_video_from_script in a background thread and store final PipelineStatus."""
    holder: dict[str, Any] = {"status": None}

    def _track(st: PipelineStatus) -> None:
        holder["status"] = st
        if on_progress is not None:
            on_progress(st)

    def _worker() -> None:
        try:
            build_video_from_script(
                title=title,
                scenes=scenes,
                caption=caption,
                output_dir=output_dir,
                stem=stem,
                theme_mode=theme_mode,
                config=config,
                on_progress=_track,
            )
        except SoctraError as exc:
            _track(PipelineStatus(stage="failed", progress=1.0, message="Failed", error=str(exc)))
        except Exception as exc:  # pragma: no cover - defensive fallback
            _track(PipelineStatus(stage="failed", progress=1.0, message="Failed", error=f"Unexpected error: {exc}"))

    thread = threading.Thread(target=_worker, name="soctra-pipeline", daemon=True)
    thread.start()
    return thread, holder
