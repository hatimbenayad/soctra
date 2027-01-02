from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING, Sequence

import numpy as np

from soctra.models import SoctraError, ToolMissingError
from soctra.sfx import SoundEvent

if TYPE_CHECKING:
    from soctra.video import SceneSpec

HOOK_SCENE_TYPES = frozenset(
    {
        "kinetic_text",
        "big_number",
        "stat",
        "split",
        "desk_strike_swap",
        "desk_repo_card",
        "visual_hero",
        "visual_stat",
        "visual_compare",
        "default_phone_scroll",
        "default_window_click",
        "default_cartridge",
        "default_grid_scan",
        "default_profile_stack",
        "default_message_compose",
        "voice_studio_caption",
        "custom_motion",
        # Mode 7 (Creator) hooks
        "creator_meme_hook",
        "creator_title_bumper",
        "creator_ui_zoom",
        "creator_code_walkthrough",
    }
)
CREATOR_SCENE_TYPES = frozenset(
    {
        "creator_meme_hook",
        "creator_title_bumper",
        "creator_ui_zoom",
        "creator_code_walkthrough",
        "creator_file_tree",
        "creator_split_reaction",
        "creator_outro_cta",
    }
)
DEFAULT_SCENE_TYPES = frozenset(
    {
        "default_phone_scroll",
        "default_window_click",
        "default_cartridge",
        "default_command_palette",
        "default_url_extract",
        "default_grid_scan",
        "default_profile_stack",
        "default_message_compose",
        "default_copy_send",
        "default_cta_tiles",
    }
)
VISUAL_SCENE_TYPES = frozenset(
    {"visual_hero", "visual_spotlight", "visual_stat", "visual_compare", "visual_gallery", "visual_cta"}
)
DESK_SCENE_TYPES = frozenset(
    {
        "desk_strike_swap",
        "desk_repo_card",
        "desk_monitor",
        "desk_terminal_install",
        "desk_torn_paper",
        "desk_key_card",
        "desk_fallback_diagram",
        "desk_social_cta",
    }
)


class MotionRuleError(SoctraError):
    """Raised when a video script or rendered output breaks the motion rulebook."""


def _scene_has_visual(scene: SceneSpec) -> bool:
    if (
        getattr(scene, "icon", None)
        or getattr(scene, "illustration_id", None)
        or getattr(scene, "layout", None)
        or getattr(scene, "mockup", None)
        or getattr(scene, "screenshot", None)
        or getattr(scene, "compare_left", None)
        or getattr(scene, "image_path", None)
        or getattr(scene, "media_path", None)
        or getattr(scene, "layers", None)
        or getattr(scene, "motion_tracks", None)
    ):
        return True
    if scene.type == "voice_studio_caption":
        return True
    if scene.type == "custom_motion":
        return bool(
            getattr(scene, "motion_tracks", None)
            or str(scene.title).strip()
            or scene.body
            or scene.steps
            or scene.custom_id
        )
    if scene.type in DEFAULT_SCENE_TYPES:
        return bool(
            str(scene.title).strip()
            or scene.body
            or scene.steps
            or scene.before
            or scene.after
            or scene.command
            or getattr(scene, "callouts", None)
            or scene.badge
        )
    if scene.type in VISUAL_SCENE_TYPES:
        return bool(
            str(scene.title).strip()
            or scene.body
            or scene.steps
            or scene.compare_left
            or scene.before
            or scene.number is not None
            or getattr(scene, "image_path", None)
        )
    if scene.type in DESK_SCENE_TYPES:
        return bool(
            str(scene.title).strip()
            or scene.body
            or scene.steps
            or scene.before
            or scene.compare_left
            or scene.command
            or scene.code
            or scene.screenshot
            or scene.number is not None
        )
    if scene.type in CREATOR_SCENE_TYPES:
        return bool(
            str(scene.title).strip()
            or scene.body
            or scene.steps
            or scene.code
            or scene.badge
            or scene.sublabel
            or scene.screenshot
            or scene.media_path
            or scene.image_path
            or scene.stamp_text
            or scene.part_badge
            or scene.highlight_lines
            or scene.insert_lines
            or scene.code_annotations
        )
    if scene.type == "kinetic_text":
        return bool(str(scene.title).strip() or scene.body)
    if scene.type in {"diagram", "split", "big_number", "stat"}:
        return bool(
            scene.steps
            or scene.stats
            or scene.bars
            or scene.code
            or scene.command
            or scene.rows
            or scene.tiles
            or scene.before
            or scene.after
            or scene.number is not None
        )
    return False


def _scene_beats(scene: SceneSpec) -> list[tuple[float, str]]:
    """Return internal visual beat timestamps (in seconds) + event kind for SFX placement."""
    dur = max(0.1, scene.end - scene.start)
    beats: list[tuple[float, str]] = []

    if scene.type in CREATOR_SCENE_TYPES:
        beats.append((scene.start + 0.12, "reveal"))
        if getattr(scene, "stamp_text", None):
            beats.append((scene.start + min(0.85, dur * 0.35), "stamp_impact"))
        for ann in getattr(scene, "code_annotations", None) or []:
            delay = float(ann.get("delaySec", 0.0)) if isinstance(ann, dict) else 0.0
            t = scene.start + 0.35 + max(0.0, delay)
            if t < scene.end - 0.1:
                beats.append((t, "sketch_draw"))
        for ins in getattr(scene, "insert_lines", None) or []:
            delay = float(ins.get("delaySec", 0.0)) if isinstance(ins, dict) else 0.0
            t = scene.start + 0.3 + max(0.0, delay)
            if t < scene.end - 0.1:
                beats.append((t, "element_appear"))
        if scene.type == "creator_code_walkthrough":
            beats.append((scene.start + 0.42, "keystroke"))
        cursor = scene.start + 1.2
        tick_idx = 0
        while cursor < scene.end - 0.35:
            kind = "keystroke" if scene.type == "creator_code_walkthrough" and tick_idx % 3 == 0 else "element_appear"
            beats.append((cursor, kind))
            cursor += 1.2
            tick_idx += 1
    elif scene.type in DESK_SCENE_TYPES:
        beats.append((scene.start + 0.14, "reveal"))
        step = 1.25
        cursor = scene.start + step
        tick_idx = 0
        while cursor < scene.end - 0.35:
            if scene.type in {"desk_terminal_install", "desk_key_card"}:
                kind = "keystroke" if tick_idx % 2 == 0 else "number_count"
            else:
                kind = "element_appear" if tick_idx % 2 == 0 else "reveal"
            beats.append((cursor, kind))
            cursor += step
            tick_idx += 1
    elif scene.type in DEFAULT_SCENE_TYPES:
        beats.append(
            (
                scene.start + 0.14,
                "reveal" if scene.type in {"default_phone_scroll", "default_cta_tiles"} else "element_appear",
            )
        )
        if scene.type == "default_cartridge":
            beats.append((scene.start + min(1.1, dur * 0.4), "number_count"))
        step = 1.15
        cursor = scene.start + step
        tick_idx = 0
        while cursor < scene.end - 0.35:
            if scene.type in {"default_command_palette", "default_message_compose"}:
                kind = "keystroke" if tick_idx % 2 == 0 else "element_appear"
            elif scene.type in {"default_window_click", "default_copy_send", "default_cta_tiles"}:
                kind = "keyword_pop" if tick_idx % 2 == 0 else "reveal"
            else:
                kind = "element_appear"
            beats.append((cursor, kind))
            cursor += step
            tick_idx += 1
    elif scene.type == "custom_motion":
        beats.append((scene.start + 0.12, "reveal"))
        tracks = getattr(scene, "motion_tracks", None) or []
        for tr in tracks:
            if not isinstance(tr, dict):
                continue
            rel = float(tr.get("atSec", 0.0) or 0.0)
            t = scene.start + max(0.0, rel)
            if t < scene.end - 0.1:
                kind = str(tr.get("sfx") or tr.get("kind") or "element_appear")
                if kind == "particle_burst":
                    beats.append((t, "keyword_pop"))
                elif kind in {"svg_path_diagram", "spotlight_mask"}:
                    beats.append((t, "reveal"))
                elif kind == "data_chart":
                    beats.append((t, "number_count"))
                elif kind == "bezier_cursor":
                    beats.append((t, "keyword_pop"))
                else:
                    beats.append((t, "element_appear"))
        cursor = scene.start + 1.25
        while cursor < scene.end - 0.35:
            if not any(abs(bt - cursor) < 0.75 for bt, _ in beats):
                beats.append((cursor, "element_appear"))
            cursor += 1.25
    elif scene.type in VISUAL_SCENE_TYPES:
        beats.append((scene.start + 0.14, "reveal" if scene.type in {"visual_hero", "visual_cta"} else "element_appear"))
        if scene.type == "visual_stat":
            beats.append((scene.start + min(0.28, dur * 0.22), "number_count"))
        step = 1.25
        cursor = scene.start + step
        while cursor < scene.end - 0.35:
            beats.append((cursor, "element_appear"))
            cursor += step
    elif scene.type == "kinetic_text":
        words = scene.title.split()
        word_window = dur * 0.42
        for i in range(1, len(words), 2):
            beats.append((scene.start + 0.08 + (i / max(1, len(words))) * word_window, "element_appear"))
        # Underline / highlight sweep beat
        beats.append((scene.start + dur * 0.48, "reveal"))
        for j in range(len(scene.body)):
            beats.append((scene.start + dur * (0.55 + (j * 0.32) / max(1, len(scene.body))), "element_appear"))
    elif scene.type in {"big_number", "stat"}:
        beats.append((scene.start + 0.15, "number_count"))
        if scene.number is not None:
            beats.append((scene.start + dur * 0.38, "reveal"))
        count = max(1, len(scene.stats) or 1)
        for j in range(1, count):
            beats.append((scene.start + 0.2 + j * (dur * 0.45 / count), "number_count"))
        for j in range(len(scene.body)):
            beats.append((scene.start + dur * (0.55 + (j * 0.32) / max(1, len(scene.body))), "element_appear"))
        if dur > 2.0:
            beats.append((scene.start + dur * 0.76, "element_appear"))
    elif scene.type == "diagram":
        n = max(1, len(scene.steps))
        for i in range(n):
            t = scene.start + 0.25 + i * (dur * 0.72 / n)
            beats.append((t, "element_appear"))
    elif scene.type == "split":
        beats.append((scene.start + 0.25, "element_appear"))
        beats.append((scene.start + dur * 0.28, "element_appear"))
        beats.append((scene.start + dur * 0.45, "reveal"))
        items = getattr(scene, "compare_right", None) or scene.after or scene.body
        for j in range(len(items)):
            beats.append((scene.start + dur * (0.55 + (j * 0.3) / max(1, len(items))), "element_appear"))

    if getattr(scene, "layout", None) and dur > 1.8:
        beats.append((scene.start + dur * 0.74, "element_appear"))

    if getattr(scene, "opens_loop", None):
        beats.append((scene.start + dur * 0.72, "element_appear"))

    # Add synthetic camera/highlight midpoint beat if a short scene is otherwise sparse
    if not beats and dur > 1.5:
        beats.append((scene.start + dur * 0.5, "element_appear"))
    return beats


def validate_motion_rules(
    scenes: list[SceneSpec],
    total_duration: float,
    *,
    motion_profile: str = "default",
) -> list[SoundEvent]:
    """Validate hard motion rules and emit sync-ready SoundEvents."""
    if not scenes:
        raise MotionRuleError("Cannot validate an empty scene list.")

    # Mode 8 (Voice Studio) is audio-to-video with continuous captions on one background.
    # It intentionally does not cut between scenes, so scene-cut rules don't apply.
    if motion_profile == "voice_studio" or all(s.type == "voice_studio_caption" for s in scenes):
        return []

    first = scenes[0]
    if first.start > 0.1 or first.type not in HOOK_SCENE_TYPES:
        raise MotionRuleError(
            "Rule 4 (Hook in first second): Scene 1 must start at 0.0s and be a bold hook "
            f"(one of {sorted(HOOK_SCENE_TYPES)}), got '{first.type}' at {first.start:.2f}s."
        )

    events: list[SoundEvent] = []
    prev_key: str | None = None

    for idx, scene in enumerate(scenes):
        scene_key = f"{scene.type}:{getattr(scene, 'layout', None) or ''}"
        if prev_key is not None and scene_key == prev_key:
            raise MotionRuleError(
                f"Rule 8 (Scene variety): Scene {idx + 1} uses '{scene.type}' right after another '{scene.type}'."
            )
        prev_key = scene_key

        if not _scene_has_visual(scene):
            raise MotionRuleError(
                f"Rule 2 (Show, don't write): Scene {idx + 1} ('{scene.title}') needs a matching 'icon' or visual elements."
            )

        dur = scene.end - scene.start
        if dur <= 0.0:
            raise MotionRuleError(f"Scene {idx + 1} has non-positive duration ({dur:.2f}s).")

        # Scene start gets a reveal on frame 0 hook or transition on cuts
        if idx == 0:
            events.append(SoundEvent(kind="reveal", time=0.05))
        else:
            events.append(SoundEvent(kind="transition", time=scene.start))

        if getattr(scene, "icon", None) in {"lock", "shield", "alert", "warning"}:
            events.append(SoundEvent(kind="warning", time=scene.start + 0.35))

        if getattr(scene, "opens_loop", None):
            events.append(SoundEvent(kind="loop_open", time=max(scene.start + 0.25, scene.end - 0.55)))
        if getattr(scene, "closes_loop", None):
            rev_t = getattr(scene, "reveal_time", None)
            if rev_t is None:
                rev_t = scene.start + 0.35
            events.append(SoundEvent(kind="loop_reveal", time=float(rev_t)))

        beats = _scene_beats(scene)
        for beat_t, beat_kind in beats:
            events.append(SoundEvent(kind=beat_kind, time=beat_t))

        # Rule 1: check max gap between visual events in long scenes (> 1.6s)
        checkpoints = sorted({scene.start, *[b[0] for b in beats], scene.end})
        max_gap = max(b - a for a, b in zip(checkpoints, checkpoints[1:]))
        # Note: continuous camera push-in runs on every scene, and checkpoints check discrete beats
        if dur > 2.2 and max_gap > 1.85:
            raise MotionRuleError(
                f"Rule 1 (Motion every 1-1.5s): Scene {idx + 1} ('{scene.title}') has a {max_gap:.2f}s "
                "gap without a new visual beat."
            )

    # Final sting near the end of the video
    if total_duration > 1.0:
        events.append(SoundEvent(kind="end_sting", time=max(0.5, total_duration - 0.35)))

    return events


def extract_interval_frames(video_path: Path, out_dir: Path, interval_sec: float = 0.5) -> list[Path]:
    """Extract video frames every `interval_sec` seconds via ffmpeg for visual & diff QA."""
    ffmpeg_cmd = shutil.which("ffmpeg")
    if ffmpeg_cmd is None:
        raise ToolMissingError("ffmpeg is required to extract interval check frames.")
    src = Path(video_path)
    if not src.is_file():
        raise SoctraError(f"Rendered video not found for frame extraction: {src}")

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("frame_*.jpg"):
        old.unlink(missing_ok=True)

    fps_val = 1.0 / max(0.1, interval_sec)
    pattern = str(out / "frame_%04d.jpg")
    proc = subprocess.run(
        [ffmpeg_cmd, "-y", "-i", str(src), "-vf", f"fps={fps_val:.4f}", "-q:v", "2", pattern],
        capture_output=True,
        text=True,
        check=False,
    )
    frames = sorted(out.glob("frame_*.jpg"))
    if proc.returncode != 0 or not frames:
        raise SoctraError("ffmpeg failed to extract interval check frames.")
    return frames


def _decode_frame_luma(frame_path: Path, width: int = 108, height: int = 192) -> np.ndarray:
    """Decode any JPG/PNG frame into downscaled grayscale bytes (0..255) via ffmpeg."""
    ffmpeg_cmd = shutil.which("ffmpeg")
    if ffmpeg_cmd is None:
        raise ToolMissingError("ffmpeg is required to compare rendered video frames.")

    proc = subprocess.run(
        [
            ffmpeg_cmd,
            "-v",
            "error",
            "-i",
            str(frame_path),
            "-vf",
            f"scale={width}:{height},format=gray",
            "-f",
            "rawvideo",
            "pipe:1",
        ],
        capture_output=True,
        check=False,
    )
    expected = width * height
    if proc.returncode != 0 or len(proc.stdout) < expected:
        raise SoctraError(f"Could not decode frame '{frame_path}' for motion verification.")
    return np.frombuffer(proc.stdout[:expected], dtype=np.uint8).astype(np.float32)


def verify_rendered_motion(frames: list[Path], min_mean_abs_diff: float = 0.5) -> list[float]:
    """Compare neighboring 0.5s frames; fail if any pair is static / almost identical."""
    if len(frames) < 2:
        raise MotionRuleError("Need at least 2 extracted frames to verify motion across time.")

    decoded = [_decode_frame_luma(p) for p in frames]
    diffs: list[float] = []
    for idx, (a, b) in enumerate(zip(decoded, decoded[1:])):
        diff = float(np.mean(np.abs(b - a)))
        diffs.append(diff)
        if diff < min_mean_abs_diff:
            raise MotionRuleError(
                f"Rendered video appears static between {frames[idx].name} and {frames[idx + 1].name} "
                f"(mean pixel diff {diff:.3f} < {min_mean_abs_diff})."
            )
    return diffs


@dataclass
class MotionAuditReport:
    """Closed-loop motion & dead-zone audit separating foreground from drifting backgrounds."""

    frame_count: int
    min_diff: float
    median_diff: float
    max_diff: float
    foreground_min_diff: float
    foreground_median_diff: float
    dead_zones: list[tuple[float, float]] = field(default_factory=list)
    issues: list[str] = field(default_factory=list)
    passed: bool = True
    diffs: list[float] = field(default_factory=list)
    foreground_diffs: list[float] = field(default_factory=list)


def audit_rendered_motion(
    frames: list[Path],
    *,
    interval_sec: float = 0.5,
    min_mean_abs_diff: float = 0.25,
    min_foreground_diff: float = 0.16,
    max_dead_zone_sec: float = 1.5,
    width: int = 108,
    height: int = 192,
) -> MotionAuditReport:
    """Evaluate full-frame and foreground safe-zone motion to catch frozen scenes & dead zones."""
    if len(frames) < 2:
        raise MotionRuleError("Need at least 2 extracted frames to audit motion across time.")

    decoded_2d = [_decode_frame_luma(p, width=width, height=height).reshape(height, width) for p in frames]
    # Center foreground safe band (excludes outer grid edges, top progress bar, bottom chrome).
    y0, y1 = int(height * 0.22), int(height * 0.76)
    x0, x1 = int(width * 0.08), int(width * 0.88)

    diffs: list[float] = []
    fg_diffs: list[float] = []
    for a, b in zip(decoded_2d, decoded_2d[1:]):
        delta = np.abs(b - a)
        diffs.append(round(float(np.mean(delta)), 4))
        fg_diffs.append(round(float(np.mean(delta[y0:y1, x0:x1])), 4))

    dead_zones: list[tuple[float, float]] = []
    issues: list[str] = []
    run_start: int | None = None
    for i, fd in enumerate(fg_diffs):
        if fd < min_foreground_diff:
            if run_start is None:
                run_start = i
        elif run_start is not None:
            dur = (i - run_start) * interval_sec
            if dur >= max_dead_zone_sec:
                dead_zones.append((round(run_start * interval_sec, 2), round(i * interval_sec, 2)))
            run_start = None
    if run_start is not None:
        dur = (len(fg_diffs) - run_start) * interval_sec
        if dur >= max_dead_zone_sec:
            dead_zones.append((round(run_start * interval_sec, 2), round(len(fg_diffs) * interval_sec, 2)))

    min_d = float(min(diffs))
    if min_d < min_mean_abs_diff:
        bad_idx = diffs.index(min_d)
        issues.append(
            f"Static interval between {frames[bad_idx].name} and {frames[bad_idx + 1].name} "
            f"(mean diff {min_d:.3f} < {min_mean_abs_diff})."
        )
    for zs, ze in dead_zones:
        issues.append(
            f"Foreground dead zone from {zs:.1f}s to {ze:.1f}s "
            f"(safe-zone diff < {min_foreground_diff} for {ze - zs:.1f}s)."
        )

    return MotionAuditReport(
        frame_count=len(frames),
        min_diff=min_d,
        median_diff=float(np.median(diffs)),
        max_diff=float(max(diffs)),
        foreground_min_diff=float(min(fg_diffs)),
        foreground_median_diff=float(np.median(fg_diffs)),
        dead_zones=dead_zones,
        issues=issues,
        passed=len(issues) == 0,
        diffs=diffs,
        foreground_diffs=fg_diffs,
    )


def _select_contact_sheet_timestamps(
    total_duration: float,
    slots: int,
    scenes: Sequence[SceneSpec] | None = None,
) -> list[float]:
    """Select representative key-beat timestamps (hook, scene mid/reveals, outro)."""
    dur = max(0.5, float(total_duration))
    if slots <= 1:
        return [round(min(dur - 0.05, 0.3), 2)]

    picks: list[float] = []
    if scenes:
        # Sample hook quickly plus midpoint/reveal of evenly distributed scenes.
        picks.append(min(dur - 0.05, max(0.05, scenes[0].start + min(0.6, (scenes[0].end - scenes[0].start) * 0.45))))
        for s in scenes:
            s_dur = max(0.1, s.end - s.start)
            rev = getattr(s, "reveal_time", None)
            if rev is not None and s.start < rev < s.end:
                picks.append(float(rev) + 0.25)
            picks.append(s.start + s_dur * 0.58)
        picks.append(max(0.05, dur - 0.45))
        # Deduplicate close timestamps while preserving order, then sample evenly down to `slots`.
        dedup: list[float] = []
        for t in sorted(max(0.0, min(dur - 0.05, x)) for x in picks):
            if not dedup or (t - dedup[-1]) >= 0.35:
                dedup.append(round(t, 2))
        if len(dedup) >= slots:
            idxs = np.linspace(0, len(dedup) - 1, num=slots)
            return [dedup[int(round(i))] for i in idxs]
        picks = dedup

    if len(picks) < slots:
        grid = np.linspace(0.2, max(0.2, dur - 0.25), num=slots)
        return [round(float(t), 2) for t in grid]
    return picks[:slots]


def _probe_video_duration(video_path: Path) -> float:
    ffprobe = shutil.which("ffprobe")
    if ffprobe is not None:
        proc = subprocess.run(
            [
                ffprobe,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(video_path),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            try:
                return max(0.5, float(proc.stdout.strip()))
            except ValueError:
                pass
    return 10.0


def generate_contact_sheet(
    video_path: Path,
    output_path: Path,
    *,
    scenes: Sequence[SceneSpec] | None = None,
    cols: int = 3,
    rows: int = 3,
    tile_width: int = 320,
    total_duration: float | None = None,
) -> Path:
    """Render a compact labeled key-beat contact sheet JPEG for single-read visual/motion QA."""
    from PIL import Image, ImageDraw

    ffmpeg_cmd = shutil.which("ffmpeg")
    if ffmpeg_cmd is None:
        raise ToolMissingError("ffmpeg is required to generate contact sheets.")
    src = Path(video_path)
    if not src.is_file():
        raise SoctraError(f"Rendered video not found for contact sheet: {src}")

    slots = max(1, int(cols) * int(rows))
    dur = float(total_duration) if total_duration is not None and total_duration > 0 else _probe_video_duration(src)
    timestamps = _select_contact_sheet_timestamps(dur, slots, scenes=scenes)
    tile_w = max(2, (int(tile_width) // 2) * 2)
    tile_h = max(2, int(round(tile_w * (16 / 9) / 2)) * 2)
    pad = 12
    sheet_w = cols * tile_w + (cols + 1) * pad
    sheet_h = rows * tile_h + (rows + 1) * pad
    sheet = Image.new("RGB", (sheet_w, sheet_h), (15, 23, 42))
    draw = ImageDraw.Draw(sheet)

    tmp_dir = Path(output_path).parent / ".tmp_sheet"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    pasted = 0
    last_err = ""
    try:
        for idx, ts in enumerate(timestamps[:slots]):
            tile_path = tmp_dir / f"tile_{idx:02d}.jpg"
            proc = subprocess.run(
                [
                    ffmpeg_cmd,
                    "-y",
                    "-v",
                    "error",
                    "-ss",
                    f"{ts:.3f}",
                    "-i",
                    str(src),
                    "-frames:v",
                    "1",
                    "-vf",
                    (
                        f"scale={tile_w}:{tile_h}:force_original_aspect_ratio=decrease,"
                        f"pad=max({tile_w}\\,iw):max({tile_h}\\,ih):(ow-iw)/2:(oh-ih)/2,"
                        f"scale={tile_w}:{tile_h}"
                    ),
                    "-q:v",
                    "3",
                    str(tile_path),
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            r = idx // cols
            c = idx % cols
            px = pad + c * (tile_w + pad)
            py = pad + r * (tile_h + pad)
            if proc.returncode == 0 and tile_path.is_file():
                with Image.open(tile_path) as im:
                    im.load()
                    tile_rgb = im.convert("RGB")
                    if tile_rgb.size != (tile_w, tile_h):
                        tile_rgb = tile_rgb.resize((tile_w, tile_h))
                    sheet.paste(tile_rgb, (px, py))
                tile_path.unlink(missing_ok=True)
                pasted += 1
            else:
                last_err = (proc.stderr or "").strip()

            # High-contrast timestamp pill in top-left corner of each tile (zero external fonts).
            label = f"{ts:05.2f}s"
            draw.rounded_rectangle((px + 8, py + 8, px + 88, py + 32), radius=6, fill=(15, 23, 42))
            draw.text((px + 16, py + 14), label, fill=(248, 250, 252))
    finally:
        try:
            if tmp_dir.exists() and not any(tmp_dir.iterdir()):
                tmp_dir.rmdir()
        except OSError:
            pass

    if pasted == 0:
        raise SoctraError(f"Failed to extract any contact sheet tiles from {src}: {last_err}")

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, format="JPEG", quality=88)
    return out
