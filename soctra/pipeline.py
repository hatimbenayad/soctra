from __future__ import annotations

import re
import threading
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any, Callable, Sequence

from soctra.avatar import prepare_avatar_pack, prepare_avatar_sheet
from soctra.config import load_config
from soctra.image_prep import prepare_scene_image
from soctra.loops import LoopBeat, ResearchFact, validate_loops
from soctra.models import SoctraConfig, SoctraError, VoiceResult, WordTiming
from soctra.motion_check import (
    MotionAuditReport,
    extract_interval_frames,
    generate_contact_sheet,
    verify_rendered_motion,
)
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
    opens_loop: str | None = None
    closes_loop: str | None = None
    reveal_word: str | None = None
    loop_tease: str | None = None
    pause_ms_before: int = 0
    layout: str | None = None
    mockup: str | None = None
    screenshot: str | None = None
    sublabel: str | None = None
    compare_left: list[str] = field(default_factory=list)
    compare_right: list[str] = field(default_factory=list)
    callouts: list[dict[str, str]] = field(default_factory=list)
    accent_color: str | None = None
    visual_kind: str | None = None
    screen_kind: str | None = None
    ink_markup: str | None = None
    desk_meta: dict[str, Any] = field(default_factory=dict)
    image_path: Path | str | None = None
    image_mode: str | None = None
    remove_background: bool = False
    avatar_pose: str | None = None
    avatar_scale: float | None = None
    media_path: str | Path | None = None
    stamp_text: str | None = None
    highlight_lines: list[int] = field(default_factory=list)
    insert_lines: list[dict[str, Any]] = field(default_factory=list)
    code_annotations: list[dict[str, Any]] = field(default_factory=list)
    part_badge: str | None = None
    layers: list[dict[str, Any]] = field(default_factory=list)
    depth_map_path: Path | str | None = None
    camera_focus: dict[str, Any] | None = None
    motion_tracks: list[dict[str, Any]] = field(default_factory=list)
    trigger_word: str | None = None
    custom_id: str | None = None


@dataclass
class PipelineResult:
    """Finished video artifacts awaiting explicit human approval before publishing."""

    video_path: Path
    voice_result: VoiceResult
    check_frames: list[Path]
    caption: str
    approved: bool = False
    contact_sheet_path: Path | None = None
    motion_report: MotionAuditReport | None = None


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


def _resolve_avatar_media(
    cfg: SoctraConfig,
    *,
    theme_mode: str,
    presenter_image: Path | None,
    avatar_bodies_image: Path | None,
    avatar_emotions_image: Path | None,
) -> tuple[Path | None, Path | None, Path | None]:
    """Prepare avatar sprite sheets once per render run without mutating disabled defaults."""
    if theme_mode in {"mode7", "creator"} and cfg.avatar.enabled:
        pack = prepare_avatar_pack(
            cfg.avatar,
            output_dir=cfg.cache_dir / "avatars",
            sticker_border_px=0,
            keep_all_components=True,
        )
        if presenter_image is None and pack.head is not None:
            presenter_image = pack.head.sheet_path
        if avatar_bodies_image is None and pack.bodies is not None:
            avatar_bodies_image = pack.bodies.sheet_path
        if avatar_emotions_image is None and pack.emotions is not None:
            avatar_emotions_image = pack.emotions.sheet_path
    elif presenter_image is None and cfg.avatar.enabled and cfg.avatar.image is not None:
        av_src = Path(cfg.avatar.image)
        if av_src.is_file():
            if cfg.avatar.cols > 1 or cfg.avatar.rows > 1:
                presenter_image = prepare_avatar_sheet(
                    av_src,
                    output_dir=cfg.cache_dir / "avatars",
                    cols=cfg.avatar.cols,
                    rows=cfg.avatar.rows,
                ).sheet_path
            else:
                presenter_image = av_src
    return presenter_image, avatar_bodies_image, avatar_emotions_image


def _render_and_verify(
    *,
    title: str,
    scene_specs: list[SceneSpec],
    voice_result: VoiceResult,
    caption: str,
    out_dir: Path,
    stem: str,
    theme_mode: str,
    cfg: SoctraConfig,
    on_progress: PipelineCallback | None,
    verify_motion: bool,
    enforce_motion_rules: bool = True,
    build_contact_sheet: bool = True,
    illustration_family: str | None,
    allow_mixed_families: bool,
    fps: int | None,
    presenter_image: Path | None,
    avatar_bodies_image: Path | None,
    avatar_emotions_image: Path | None,
) -> PipelineResult:
    _emit(on_progress, "rendering_video", 0.55, "Rendering 1080x1920 Remotion video with SFX")
    video_path = render_video(
        scene_specs,
        voice_result,
        out_dir / f"{stem}.mp4",
        title=title,
        theme_mode=theme_mode,
        config=cfg,
        enforce_motion_rules=enforce_motion_rules,
        illustration_family=illustration_family,
        allow_mixed_families=allow_mixed_families,
        fps=fps,
        presenter_image=presenter_image,
        avatar_bodies_image=avatar_bodies_image,
        avatar_emotions_image=avatar_emotions_image,
    )

    _emit(on_progress, "extracting_frames", 0.85, "Extracting 0.5s check frames and verifying motion")
    check_frames = extract_interval_frames(video_path, out_dir / f"{stem}_frames", interval_sec=0.5)
    if verify_motion:
        if theme_mode in {"default", "mode5", "desk", "mode6", "visual", "nanobanana", "mode7", "creator"}:
            verify_rendered_motion(check_frames, min_mean_abs_diff=0.25)
        else:
            verify_rendered_motion(check_frames)

    sheet_path: Path | None = None
    if build_contact_sheet and video_path.is_file():
        try:
            sheet_path = generate_contact_sheet(
                video_path,
                out_dir / f"{stem}_contact_sheet.jpg",
                scenes=scene_specs,
                total_duration=voice_result.total_duration,
            )
        except Exception:
            sheet_path = None

    result = PipelineResult(
        video_path=video_path,
        voice_result=voice_result,
        check_frames=check_frames,
        caption=caption,
        approved=False,
        contact_sheet_path=sheet_path,
    )
    _emit(on_progress, "awaiting_approval", 1.0, "Ready for human review and approval", result=result)
    return result


def build_video_from_script(
    title: str,
    scenes: list[ScriptScene],
    caption: str,
    output_dir: Path,
    stem: str = "short",
    theme_mode: str = "default",
    config: SoctraConfig | None = None,
    on_progress: PipelineCallback | None = None,
    verify_motion: bool = True,
    enforce_motion_rules: bool = True,
    build_contact_sheet: bool = True,
    illustration_family: str | None = None,
    allow_mixed_families: bool = False,
    fps: int | None = None,
    presenter_image: Path | None = None,
    avatar_bodies_image: Path | None = None,
    avatar_emotions_image: Path | None = None,
) -> PipelineResult:
    """Run voice -> scene timing -> Remotion render + SFX -> 0.5s motion check, pausing for approval."""
    if not scenes:
        raise SoctraError("Cannot build video from an empty scene list.")
    for idx, s in enumerate(scenes):
        if not s.narration or not s.narration.strip():
            raise SoctraError(f"Scene {idx + 1} has empty narration.")

    cfg = config or load_config()
    presenter_image, avatar_bodies_image, avatar_emotions_image = _resolve_avatar_media(
        cfg,
        theme_mode=theme_mode,
        presenter_image=presenter_image,
        avatar_bodies_image=avatar_bodies_image,
        avatar_emotions_image=avatar_emotions_image,
    )
    # Mode 5 (Editorial Desk) uses a slightly snappier voice pace (1.07x) unless user already customized speed.
    if theme_mode in {"mode5", "desk"} and abs(cfg.voice.speed - 1.0) < 1e-6:
        cfg = replace(cfg, voice=replace(cfg.voice, speed=1.07))
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    _emit(on_progress, "synthesizing_voice", 0.2, "Generating Kokoro voiceover and word timings")
    pauses = [max(0, int(s.pause_ms_before)) for s in scenes]
    voice_result = synthesize_voice(
        [s.narration for s in scenes],
        config=cfg,
        output_dir=out_dir,
        stem=stem,
        pause_ms_before=pauses if any(pauses) else None,
    )

    scene_specs: list[SceneSpec] = []
    cutout_cache = cfg.cache_dir / "cutouts"
    for scene, seg in zip(scenes, voice_result.segments):
        reveal_time = _find_reveal_time(seg.words, scene.reveal_word, seg.start)
        prepared_img = (
            prepare_scene_image(
                scene.image_path,
                remove_background=scene.remove_background,
                cache_dir=cutout_cache,
            )
            if scene.image_path is not None
            else None
        )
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
                opens_loop=scene.opens_loop,
                closes_loop=scene.closes_loop,
                reveal_word=scene.reveal_word,
                reveal_time=reveal_time,
                loop_tease=scene.loop_tease,
                layout=scene.layout,
                mockup=scene.mockup,
                screenshot=scene.screenshot,
                sublabel=scene.sublabel,
                compare_left=scene.compare_left,
                compare_right=scene.compare_right,
                callouts=scene.callouts,
                accent_color=scene.accent_color,
                visual_kind=scene.visual_kind,
                screen_kind=scene.screen_kind,
                ink_markup=scene.ink_markup,
                desk_meta=scene.desk_meta,
                image_path=prepared_img,
                image_mode=scene.image_mode,
                avatar_pose=scene.avatar_pose,
                avatar_scale=scene.avatar_scale,
                media_path=scene.media_path,
                stamp_text=scene.stamp_text,
                highlight_lines=scene.highlight_lines,
                insert_lines=scene.insert_lines,
                code_annotations=scene.code_annotations,
                part_badge=scene.part_badge,
                layers=[dict(layer) for layer in scene.layers],
                depth_map_path=scene.depth_map_path,
                camera_focus=dict(scene.camera_focus) if scene.camera_focus is not None else None,
                motion_tracks=[dict(tr) for tr in scene.motion_tracks],
                trigger_word=scene.trigger_word,
                custom_id=scene.custom_id,
            )
        )

    return _render_and_verify(
        title=title,
        scene_specs=scene_specs,
        voice_result=voice_result,
        caption=caption,
        out_dir=out_dir,
        stem=stem,
        theme_mode=theme_mode,
        cfg=cfg,
        on_progress=on_progress,
        verify_motion=verify_motion,
        enforce_motion_rules=enforce_motion_rules,
        build_contact_sheet=build_contact_sheet,
        illustration_family=illustration_family,
        allow_mixed_families=allow_mixed_families,
        fps=fps,
        presenter_image=presenter_image,
        avatar_bodies_image=avatar_bodies_image,
        avatar_emotions_image=avatar_emotions_image,
    )


def build_video_from_recording(
    title: str,
    scenes: Sequence[SceneSpec | ScriptScene],
    caption: str,
    output_dir: Path,
    audio_path: Path | None = None,
    *,
    voice_result: VoiceResult | None = None,
    stem: str = "short",
    theme_mode: str = "default",
    language: str | None = "auto",
    model_size: str | None = None,
    vad_filter: bool | None = None,
    use_whisperx: bool = True,
    edited_segments: list[Any] | None = None,
    config: SoctraConfig | None = None,
    on_progress: PipelineCallback | None = None,
    verify_motion: bool = True,
    enforce_motion_rules: bool = True,
    build_contact_sheet: bool = True,
    illustration_family: str | None = None,
    allow_mixed_families: bool = False,
    fps: int | None = None,
    presenter_image: Path | None = None,
    avatar_bodies_image: Path | None = None,
    avatar_emotions_image: Path | None = None,
) -> PipelineResult:
    """Build a multi-scene 1080x1920 Remotion video in any mode synced to the user's real voice."""
    if not scenes:
        raise SoctraError("Cannot build video from an empty scene list.")
    if voice_result is None and audio_path is None:
        raise SoctraError("Provide either 'audio_path' or pre-analyzed 'voice_result'.")

    # Local import avoids circular dependency with bridge.py importing ScriptScene.
    from soctra.voice_studio.bridge import align_scenes_to_voice, voice_result_from_recording

    cfg = config or load_config()
    presenter_image, avatar_bodies_image, avatar_emotions_image = _resolve_avatar_media(
        cfg,
        theme_mode=theme_mode,
        presenter_image=presenter_image,
        avatar_bodies_image=avatar_bodies_image,
        avatar_emotions_image=avatar_emotions_image,
    )
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    if voice_result is None:
        assert audio_path is not None
        _emit(on_progress, "analyzing_voice", 0.2, "Transcribing and aligning your voice recording")
        voice_result = voice_result_from_recording(
            audio_path,
            language=language,
            model_size=model_size,
            vad_filter=vad_filter,
            use_whisperx=use_whisperx,
            output_dir=out_dir,
            stem=stem,
            config=cfg,
            edited_segments=edited_segments,
        )

    scene_specs = align_scenes_to_voice(
        scenes,
        voice_result,
        cutout_cache=cfg.cache_dir / "cutouts",
    )
    return _render_and_verify(
        title=title,
        scene_specs=scene_specs,
        voice_result=voice_result,
        caption=caption,
        out_dir=out_dir,
        stem=stem,
        theme_mode=theme_mode,
        cfg=cfg,
        on_progress=on_progress,
        verify_motion=verify_motion,
        enforce_motion_rules=enforce_motion_rules,
        build_contact_sheet=build_contact_sheet,
        illustration_family=illustration_family,
        allow_mixed_families=allow_mixed_families,
        fps=fps,
        presenter_image=presenter_image,
        avatar_bodies_image=avatar_bodies_image,
        avatar_emotions_image=avatar_emotions_image,
    )


def _find_reveal_time(words: list[WordTiming], reveal_word: str | None, seg_start: float) -> float | None:
    if not reveal_word:
        return None
    target = re.sub(r"[^a-z0-9]+", "", reveal_word.lower())
    for w in words:
        cleaned = re.sub(r"[^a-z0-9]+", "", w.word.lower())
        if cleaned == target or (target and target in cleaned):
            return w.start
    return seg_start + 0.3


def beats_to_script_scenes(beats: list[LoopBeat], *, pause_ms: int = 250) -> list[ScriptScene]:
    """Map validated LoopBeats 1-to-1 into ScriptScenes with answer pauses."""
    out: list[ScriptScene] = []
    for idx, b in enumerate(beats):
        scene_type = b.scene_type
        if not scene_type:
            if b.steps:
                scene_type = "diagram"
            elif b.number is not None:
                scene_type = "big_number"
            else:
                scene_type = "kinetic_text"

        out.append(
            ScriptScene(
                type=scene_type,
                title=b.title or b.text,
                narration=b.text,
                badge=b.badge,
                body=list(b.body),
                number=b.number,
                prefix=b.prefix,
                suffix=b.suffix,
                steps=list(b.steps),
                ghost=(b.reveal_word or "").upper() or None,
                opens_loop=b.opens,
                closes_loop=b.closes,
                reveal_word=b.reveal_word,
                loop_tease=b.tease_text,
                pause_ms_before=pause_ms if (idx > 0 and b.closes) else 0,
            )
        )
    return out


def build_video_from_loops(
    title: str,
    beats: list[LoopBeat],
    facts: dict[str, ResearchFact],
    caption: str,
    output_dir: Path,
    stem: str = "short",
    theme_mode: str = "default",
    config: SoctraConfig | None = None,
    on_progress: PipelineCallback | None = None,
    verify_motion: bool = True,
) -> PipelineResult:
    """Validate open-and-close loops, map 1 beat -> 1 scene, add answer pauses, and render."""
    cfg = config or load_config()
    issues = validate_loops(
        beats,
        facts,
        allow_series_teaser=cfg.loops.series_teaser,
        max_open_gap=cfg.loops.max_open_gap,
    )
    if issues:
        msg = "; ".join(f"[{i.code} @ beat {i.beat_index}] {i.message}" for i in issues)
        raise SoctraError(f"Cannot build video from invalid loop script: {msg}")

    scenes = beats_to_script_scenes(beats, pause_ms=cfg.loops.pause_ms)
    return build_video_from_script(
        title=title,
        scenes=scenes,
        caption=caption,
        output_dir=output_dir,
        stem=stem,
        theme_mode=theme_mode,
        config=cfg,
        on_progress=on_progress,
        verify_motion=verify_motion,
    )


def run_pipeline_background(
    title: str,
    scenes: list[ScriptScene],
    caption: str,
    output_dir: Path,
    stem: str = "short",
    theme_mode: str = "default",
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
