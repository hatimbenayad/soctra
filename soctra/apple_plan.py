from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from soctra.config import load_config
from soctra.models import SoctraConfig, SoctraError, ToolMissingError, VoiceResult, VoiceSegment, WordTiming
from soctra.motion_check import extract_interval_frames, verify_rendered_motion
from soctra.pipeline import PipelineResult, ScriptScene, build_video_from_script
from soctra.video import SceneSpec, render_video

VALID_APPLE_ACCENTS = frozenset({"blue", "purple", "amber", "silver"})


@dataclass
class ApplePlan:
    """Structured JSON plan driving Mode 4 (Apple Keynote) renders."""

    title: str
    caption: str
    theme_mode: str = "apple"
    fps: int = 30
    accent: str = "blue"
    source_video: Path | None = None
    presenter_image: Path | None = None
    scenes: list[dict[str, Any]] = None  # type: ignore[assignment]


def load_apple_plan(plan_path: Path) -> ApplePlan:
    """Load and validate a Mode 4 JSON scene plan."""
    p = Path(plan_path)
    if not p.is_file():
        raise SoctraError(f"Plan file not found: {p}")
    try:
        raw = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise SoctraError(f"Invalid JSON in plan file '{p}': {exc}") from exc

    if not isinstance(raw, dict):
        raise SoctraError("Plan JSON root must be an object.")
    scenes = raw.get("scenes")
    if not isinstance(scenes, list) or not scenes:
        raise SoctraError("Plan JSON must include a non-empty 'scenes' array.")

    fps = int(raw.get("fps", 30))
    if fps not in {30, 60}:
        raise SoctraError(f"Plan 'fps' must be 30 or 60, got {fps}.")

    accent = str(raw.get("accent", "blue")).strip().lower()
    if accent not in VALID_APPLE_ACCENTS:
        raise SoctraError(f"Unsupported Apple accent '{accent}'. Choose one of {sorted(VALID_APPLE_ACCENTS)}.")

    src_vid_raw = raw.get("source_video")
    src_vid = Path(src_vid_raw) if src_vid_raw else None
    if src_vid is not None and not src_vid.is_absolute():
        candidate = (p.parent / src_vid).resolve()
        src_vid = candidate if candidate.is_file() else src_vid

    pres_raw = raw.get("presenter_image")
    pres_img = Path(pres_raw) if pres_raw else None
    if pres_img is not None and not pres_img.is_absolute():
        candidate_p = (p.parent / pres_img).resolve()
        pres_img = candidate_p if candidate_p.is_file() else pres_img

    return ApplePlan(
        title=str(raw.get("title", "Soctra Apple Keynote")).strip() or "Soctra Apple Keynote",
        caption=str(raw.get("caption", "")).strip(),
        theme_mode=str(raw.get("theme_mode", "apple")).strip() or "apple",
        fps=fps,
        accent=accent,
        source_video=src_vid,
        presenter_image=pres_img,
        scenes=scenes,
    )


def _extract_talking_head_audio(video_path: Path, wav_out: Path) -> float:
    """Extract normalized mono/stereo 48kHz WAV from talking-head footage via ffmpeg."""
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise ToolMissingError("ffmpeg is required to extract audio from talking-head footage.")
    wav_out.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        [
            ffmpeg,
            "-y",
            "-v",
            "error",
            "-i",
            str(video_path),
            "-vn",
            "-acodec",
            "pcm_s16le",
            "-ar",
            "48000",
            "-ac",
            "2",
            str(wav_out),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0 or not wav_out.is_file():
        raise SoctraError(f"Could not extract audio from '{video_path}': {proc.stderr.strip()}")

    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        pr = subprocess.run(
            [
                ffprobe,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(wav_out),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if pr.returncode == 0 and pr.stdout.strip():
            return float(pr.stdout.strip())
    return 0.0


def _transcribe_talking_head_words(wav_path: Path, cfg: SoctraConfig) -> tuple[list[WordTiming], float]:
    """Transcribe word timestamps from talking-head WAV via faster-whisper (no TTS needed)."""
    from soctra.transcriber import _get_model

    model = _get_model(cfg)
    segments_iter, info = model.transcribe(
        str(wav_path),
        language=cfg.language,
        vad_filter=cfg.vad_filter,
        word_timestamps=True,
    )
    words: list[WordTiming] = []
    max_end = 0.0
    for seg in segments_iter:
        if getattr(seg, "words", None):
            for w in seg.words:
                txt = str(w.word).strip()
                if txt:
                    words.append(WordTiming(word=txt, start=float(w.start), end=float(w.end)))
                    max_end = max(max_end, float(w.end))
        else:
            max_end = max(max_end, float(seg.end))
    duration = float(getattr(info, "duration", 0.0) or max_end)
    return words, duration


def _build_scene_spec_from_dict(item: dict[str, Any], start: float, end: float) -> SceneSpec:
    return SceneSpec(
        type=str(item.get("type", "apple_hero")),
        title=str(item.get("title", "")),
        start=start,
        end=end,
        badge=item.get("badge"),
        sublabel=item.get("sublabel"),
        body=list(item.get("body") or []),
        steps=list(item.get("steps") or []),
        callouts=list(item.get("callouts") or []),
        number=item.get("number"),
        prefix=item.get("prefix"),
        suffix=item.get("suffix"),
        stats=list(item.get("stats") or []),
        compare_left=list(item.get("compare_left") or []),
        compare_right=list(item.get("compare_right") or []),
        before=list(item.get("before") or []),
        after=list(item.get("after") or []),
        headers=list(item.get("headers") or []),
        code=item.get("code"),
        command=item.get("command"),
        output=list(item.get("output") or []),
        screenshot=item.get("screenshot"),
        mockup=item.get("mockup"),
        invert=bool(item.get("invert", False)),
        reveal_word=item.get("reveal_word"),
        accent_color=item.get("accent_color"),
        talking_head_mode=item.get("talking_head_mode"),
        transition=item.get("transition"),
        visual_kind=item.get("visual_kind"),
        screen_kind=item.get("screen_kind"),
        ink_markup=item.get("ink_markup"),
        desk_meta=dict(item.get("desk_meta") or {}),
        icon=item.get("icon"),
        bars=list(item.get("bars") or []),
        tiles=list(item.get("tiles") or []),
        rows=list(item.get("rows") or []),
    )


def render_apple_plan(
    plan_path: Path,
    output_dir: Path | None = None,
    *,
    fps: int | None = None,
    config: SoctraConfig | None = None,
    verify_motion: bool = True,
) -> PipelineResult:
    """Execute a Mode 4 JSON plan (either Kokoro script-driven or talking-head footage)."""
    plan = load_apple_plan(plan_path)
    cfg = config or load_config()
    eff_fps = fps if fps is not None else plan.fps
    stem = Path(plan_path).stem
    out_dir = Path(output_dir) if output_dir is not None else Path(cfg.output_dir) / stem
    out_dir.mkdir(parents=True, exist_ok=True)

    # Path A: Talking-head source video (uses faster-whisper STT only, no TTS)
    if plan.source_video is not None:
        if not plan.source_video.is_file():
            raise SoctraError(f"Source talking-head video not found: {plan.source_video}")
        wav_path = out_dir / f"{stem}_source.wav"
        timing_path = out_dir / f"{stem}.timing.json"
        probe_dur = _extract_talking_head_audio(plan.source_video, wav_path)
        words, stt_dur = _transcribe_talking_head_words(wav_path, cfg)
        total_duration = max(probe_dur, stt_dur, 1.0)
        timing_payload = {
            "total_duration": round(total_duration, 3),
            "words": [w.to_dict() for w in words],
            "segments": [],
        }
        timing_path.write_text(json.dumps(timing_payload, indent=2, ensure_ascii=False), encoding="utf-8")

        n = len(plan.scenes)
        scene_specs: list[SceneSpec] = []
        for idx, item in enumerate(plan.scenes):
            s_start = float(item.get("start", round((idx / n) * total_duration, 3)))
            s_end = float(item.get("end", round(((idx + 1) / n) * total_duration, 3)))
            scene_specs.append(_build_scene_spec_from_dict(item, s_start, s_end))

        voice_res = VoiceResult(
            audio_path=wav_path,
            sample_rate=48000,
            total_duration=total_duration,
            language=cfg.language or "auto",
            voice="source_video",
            segments=[
                VoiceSegment(index=0, text=plan.title, start=0.0, end=total_duration, duration=total_duration, words=words)
            ],
            words=words,
            timing_json_path=timing_path,
        )
        video_path = render_video(
            scene_specs,
            voice_res,
            out_dir / f"{stem}.mp4",
            title=plan.title,
            theme_mode=plan.theme_mode,
            config=cfg,
            enforce_motion_rules=verify_motion,
            fps=eff_fps,
            source_video=plan.source_video,
            apple_accent=plan.accent,
        )
        check_frames = extract_interval_frames(video_path, out_dir / f"{stem}_frames", interval_sec=0.5)
        if verify_motion:
            if plan.theme_mode == "apple":
                verify_rendered_motion(check_frames, min_mean_abs_diff=0.15)
            elif plan.theme_mode in {"mode5", "desk"}:
                verify_rendered_motion(check_frames, min_mean_abs_diff=0.25)
            else:
                verify_rendered_motion(check_frames)
        return PipelineResult(
            video_path=video_path,
            voice_result=voice_res,
            check_frames=check_frames,
            caption=plan.caption,
            approved=False,
        )

    # Path B: Script-driven Mode 4 (Kokoro voiceover + Apple Keynote visuals)
    script_scenes: list[ScriptScene] = []
    for item in plan.scenes:
        narration = str(item.get("narration", "")).strip()
        if not narration:
            raise SoctraError(
                f"Scene '{item.get('title', 'untitled')}' needs 'narration' when 'source_video' is not set."
            )
        script_scenes.append(
            ScriptScene(
                type=str(item.get("type", "apple_hero")),
                title=str(item.get("title", "")),
                narration=narration,
                badge=item.get("badge"),
                sublabel=item.get("sublabel"),
                body=list(item.get("body") or []),
                steps=list(item.get("steps") or []),
                callouts=list(item.get("callouts") or []),
                number=item.get("number"),
                prefix=item.get("prefix"),
                suffix=item.get("suffix"),
                stats=list(item.get("stats") or []),
                compare_left=list(item.get("compare_left") or []),
                compare_right=list(item.get("compare_right") or []),
                before=list(item.get("before") or []),
                after=list(item.get("after") or []),
                headers=list(item.get("headers") or []),
                code=item.get("code"),
                command=item.get("command"),
                output=list(item.get("output") or []),
                screenshot=item.get("screenshot"),
                mockup=item.get("mockup"),
                invert=bool(item.get("invert", False)),
                reveal_word=item.get("reveal_word"),
                opens_loop=item.get("opens_loop"),
                closes_loop=item.get("closes_loop"),
                pause_ms_before=int(item.get("pause_ms_before", 0)),
                accent_color=item.get("accent_color"),
                talking_head_mode=item.get("talking_head_mode"),
                transition=item.get("transition"),
                visual_kind=item.get("visual_kind"),
                screen_kind=item.get("screen_kind"),
                ink_markup=item.get("ink_markup"),
                desk_meta=dict(item.get("desk_meta") or {}),
                icon=item.get("icon"),
                bars=list(item.get("bars") or []),
                tiles=list(item.get("tiles") or []),
                rows=list(item.get("rows") or []),
            )
        )

    return build_video_from_script(
        title=plan.title,
        scenes=script_scenes,
        caption=plan.caption,
        output_dir=out_dir,
        stem=stem,
        theme_mode=plan.theme_mode,
        config=cfg,
        verify_motion=verify_motion,
        fps=eff_fps,
        apple_accent=plan.accent,
        presenter_image=plan.presenter_image,
    )
