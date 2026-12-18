from pathlib import Path
from types import SimpleNamespace
import numpy as np
import pytest

from soctra.motion_check import (
    MotionRuleError,
    extract_interval_frames,
    validate_motion_rules,
    verify_rendered_motion,
)
from soctra.video import SceneSpec


def test_validate_motion_rules_rejects_non_hook_start() -> None:
    scenes = [
        SceneSpec(type="diagram", title="Not a hook", start=0.0, end=3.0, steps=["A", "B"]),
    ]
    with pytest.raises(MotionRuleError, match="Rule 4"):
        validate_motion_rules(scenes, 3.0)


def test_validate_motion_rules_rejects_consecutive_same_type() -> None:
    scenes = [
        SceneSpec(type="kinetic_text", title="Hook", start=0.0, end=2.5, icon="zap"),
        SceneSpec(type="kinetic_text", title="Repeat", start=2.5, end=5.0, icon="zap"),
    ]
    with pytest.raises(MotionRuleError, match="Rule 8"):
        validate_motion_rules(scenes, 5.0)


def test_validate_motion_rules_allows_iconless_text_and_rejects_empty_data_scene() -> None:
    text_only = [
        SceneSpec(type="kinetic_text", title="Clean Paper Hook", start=0.0, end=2.5, body=["Zero icons"], opens_loop="L1"),
    ]
    events = validate_motion_rules(text_only, 2.5)
    assert any(e.kind == "loop_open" for e in events)

    empty_diagram = [
        SceneSpec(type="kinetic_text", title="Hook", start=0.0, end=2.0),
        SceneSpec(type="diagram", title="Empty", start=2.0, end=4.0, steps=[]),
    ]
    with pytest.raises(MotionRuleError, match="Rule 2"):
        validate_motion_rules(empty_diagram, 4.0)


def test_validate_motion_rules_emits_sound_events() -> None:
    scenes = [
        SceneSpec(type="kinetic_text", title="Zero Paid APIs", start=0.0, end=3.0, icon="lock", body=["Local only"], opens_loop="L1"),
        SceneSpec(type="big_number", title="Daily Budget", start=3.0, end=6.0, icon="zap", number=30, suffix=" Reels", closes_loop="L1", reveal_time=3.4),
        SceneSpec(type="diagram", title="Flow", start=6.0, end=9.5, steps=["Link", "Audio", "Transcript"]),
    ]
    events = validate_motion_rules(scenes, 9.5)
    kinds = {e.kind for e in events}
    assert "reveal" in kinds
    assert "transition" in kinds
    assert "number_count" in kinds
    assert "warning" in kinds  # lock icon emits warning SFX
    assert "loop_open" in kinds
    assert "loop_reveal" in kinds
    assert "end_sting" in kinds


def test_verify_rendered_motion_detects_static_and_moving_frames(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    f1 = tmp_path / "frame_0001.jpg"
    f2 = tmp_path / "frame_0002.jpg"
    f3 = tmp_path / "frame_0003.jpg"
    for f in (f1, f2, f3):
        f.write_bytes(b"img")

    # Static pair (f1 == f2) fails
    arr_a = np.full(108 * 192, 20.0, dtype=np.float32)
    arr_b = np.full(108 * 192, 20.1, dtype=np.float32)
    mapping = {f1: arr_a, f2: arr_b, f3: np.full(108 * 192, 80.0, dtype=np.float32)}
    monkeypatch.setattr("soctra.motion_check._decode_frame_luma", lambda p: mapping[p])

    with pytest.raises(MotionRuleError, match="static"):
        verify_rendered_motion([f1, f2, f3], min_mean_abs_diff=0.5)

    # Moving frames pass
    mapping[f2] = np.full(108 * 192, 50.0, dtype=np.float32)
    diffs = verify_rendered_motion([f1, f2, f3], min_mean_abs_diff=0.5)
    assert len(diffs) == 2
    assert all(d >= 0.5 for d in diffs)


def test_extract_interval_frames_invokes_ffmpeg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    mp4 = tmp_path / "v.mp4"
    mp4.write_bytes(b"mp4")
    monkeypatch.setattr("shutil.which", lambda name: "/usr/bin/ffmpeg")

    def fake_run(cmd, *args, **kwargs):
        out_dir = Path(cmd[-1]).parent
        (out_dir / "frame_0001.jpg").write_bytes(b"1")
        (out_dir / "frame_0002.jpg").write_bytes(b"2")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)
    frames = extract_interval_frames(mp4, tmp_path / "frames", interval_sec=0.5)
    assert len(frames) == 2
