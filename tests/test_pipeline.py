from pathlib import Path
from types import SimpleNamespace
import pytest

from soctra.models import SoctraConfig, SoctraError, ToolMissingError, VoiceResult, VoiceSegment, WordTiming
from soctra.pipeline import (
    PipelineStatus,
    ScriptScene,
    build_video_from_script,
    run_pipeline_background,
)


def test_build_video_from_script_empty_scenes_raises(tmp_path: Path) -> None:
    with pytest.raises(SoctraError, match="empty"):
        build_video_from_script("Title", [], "Caption", tmp_path)


def test_build_video_from_script_syncs_scenes_and_requires_approval(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wav = tmp_path / "demo.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "demo.timing.json"
    timing.write_text("{}", encoding="utf-8")

    fake_vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=4.5,
        language="a",
        voice="af_heart",
        segments=[
            VoiceSegment(0, "Scene one.", 0.0, 2.0, 2.0, [WordTiming("Scene", 0.0, 0.5)]),
            VoiceSegment(1, "Scene two.", 2.0, 4.5, 2.5, [WordTiming("two.", 2.0, 2.5)]),
        ],
        words=[WordTiming("Scene", 0.0, 0.5), WordTiming("two.", 2.0, 2.5)],
        timing_json_path=timing,
    )

    captured_scenes = []
    monkeypatch.setattr("soctra.pipeline.synthesize_voice", lambda *a, **kw: fake_vr)

    def fake_render(scenes, vr, out_path, **kwargs):
        captured_scenes.extend(scenes)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(b"mp4")
        return out_path

    monkeypatch.setattr("soctra.pipeline.render_video", fake_render)
    monkeypatch.setattr(
        "soctra.pipeline.extract_interval_frames",
        lambda vp, fd, interval_sec=0.5: [
            tmp_path / "f1.jpg",
            tmp_path / "f2.jpg",
        ],
    )
    (tmp_path / "f1.jpg").write_bytes(b"1")
    (tmp_path / "f2.jpg").write_bytes(b"2")
    monkeypatch.setattr("soctra.pipeline.verify_rendered_motion", lambda frames, min_mean_abs_diff=0.5: [5.0])

    events: list[PipelineStatus] = []
    scenes = [
        ScriptScene(type="kinetic_text", title="First", narration="Scene one.", icon="zap", body=["Point A"]),
        ScriptScene(type="diagram", title="Second", narration="Scene two.", steps=["Step A", "Step B"]),
    ]
    res = build_video_from_script(
        title="My Short",
        scenes=scenes,
        caption="Check this out #coding",
        output_dir=tmp_path,
        stem="demo",
        config=SoctraConfig(),
        on_progress=events.append,
    )

    assert res.approved is False
    assert res.caption == "Check this out #coding"
    assert len(captured_scenes) == 2
    assert (captured_scenes[0].start, captured_scenes[0].end) == (0.0, 2.0)
    assert (captured_scenes[1].start, captured_scenes[1].end) == (2.0, 4.5)
    assert len(res.check_frames) == 2
    assert all(p.is_file() for p in res.check_frames)
    assert events[-1].stage == "awaiting_approval"


def test_build_video_missing_ffmpeg_raises_tool_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wav = tmp_path / "demo.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "demo.timing.json"
    timing.write_text("{}", encoding="utf-8")
    fake_vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=2.0,
        language="a",
        voice="af_heart",
        segments=[VoiceSegment(0, "One.", 0.0, 2.0, 2.0)],
        words=[],
        timing_json_path=timing,
    )
    monkeypatch.setattr("soctra.pipeline.synthesize_voice", lambda *a, **kw: fake_vr)
    monkeypatch.setattr("soctra.pipeline.render_video", lambda *a, **kw: tmp_path / "demo.mp4")
    monkeypatch.setattr("shutil.which", lambda name: None)

    scenes = [ScriptScene(type="kinetic_text", title="First", narration="One.", icon="zap")]
    with pytest.raises(ToolMissingError, match="ffmpeg"):
        build_video_from_script("T", scenes, "Cap", tmp_path, stem="demo")


def test_run_pipeline_background_reports_failure(tmp_path: Path) -> None:
    events: list[PipelineStatus] = []
    thread, holder = run_pipeline_background(
        title="Bad",
        scenes=[],
        caption="Cap",
        output_dir=tmp_path,
        on_progress=events.append,
    )
    thread.join(timeout=5.0)
    assert holder["status"].stage == "failed"
    assert "empty" in (holder["status"].error or "").lower()


def test_script_scene_steps_and_stats_reach_scene_specs(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wav = tmp_path / "demo.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "demo.timing.json"
    timing.write_text("{}", encoding="utf-8")
    fake_vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=4.0,
        language="a",
        voice="af_heart",
        segments=[
            VoiceSegment(0, "Flow.", 0.0, 2.0, 2.0),
            VoiceSegment(1, "Numbers.", 2.0, 4.0, 2.0),
        ],
        words=[],
        timing_json_path=timing,
    )
    captured: list = []
    monkeypatch.setattr("soctra.pipeline.synthesize_voice", lambda *a, **kw: fake_vr)

    def fake_render(scenes, vr, out_path, **kwargs):
        captured.extend(scenes)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(b"mp4")
        return out_path

    monkeypatch.setattr("soctra.pipeline.render_video", fake_render)
    monkeypatch.setattr(
        "soctra.pipeline.extract_interval_frames",
        lambda vp, fd, interval_sec=0.5: [tmp_path / "a.jpg", tmp_path / "b.jpg"],
    )
    monkeypatch.setattr("soctra.pipeline.verify_rendered_motion", lambda frames, min_mean_abs_diff=0.5: [5.0])

    scenes = [
        ScriptScene(type="diagram", title="Flow", narration="Flow.", steps=["A", "B"]),
        ScriptScene(type="stat", title="Numbers", narration="Numbers.", stats=[{"label": "X", "value": 5}]),
    ]
    build_video_from_script("T", scenes, "Cap", tmp_path, stem="demo", verify_motion=False)
    assert captured[0].steps == ["A", "B"]
    assert captured[1].stats == [{"label": "X", "value": 5}]
