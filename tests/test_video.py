import json
from pathlib import Path
from types import SimpleNamespace
import pytest

from soctra.models import AudioConfig, SoctraConfig, SoctraError, ToolMissingError, VoiceResult
from soctra.video import SceneSpec, render_video


def _fake_voice_result(tmp_path: Path) -> VoiceResult:
    wav = tmp_path / "voice.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "voice.timing.json"
    timing.write_text(
        json.dumps(
            {
                "total_duration": 3.0,
                "words": [{"word": "Hello", "start": 0.0, "end": 0.5}],
            }
        ),
        encoding="utf-8",
    )
    return VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=3.0,
        language="a",
        voice="af_heart",
        segments=[],
        words=[],
        timing_json_path=timing,
    )


def test_render_video_requires_non_empty_scenes(tmp_path: Path) -> None:
    vr = _fake_voice_result(tmp_path)
    with pytest.raises(SoctraError, match="empty"):
        render_video([], vr, tmp_path / "out.mp4")


def test_render_video_missing_node_raises_tool_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("shutil.which", lambda name: None)
    vr = _fake_voice_result(tmp_path)
    scenes = [SceneSpec(type="kinetic_text", title="Hi", start=0.0, end=3.0, icon="zap")]
    with pytest.raises(ToolMissingError, match="Node.js"):
        render_video(scenes, vr, tmp_path / "out.mp4")


def test_render_video_missing_node_modules_raises_tool_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    vr = _fake_voice_result(tmp_path)
    video_dir = tmp_path / "video"
    video_dir.mkdir()
    scenes = [SceneSpec(type="kinetic_text", title="Hi", start=0.0, end=3.0, icon="zap")]
    with pytest.raises(ToolMissingError, match="npm install"):
        render_video(scenes, vr, tmp_path / "out.mp4", video_dir=video_dir)


def test_render_video_invokes_remotion_and_cleans_staged_files(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    vr = _fake_voice_result(tmp_path)
    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    out_mp4 = tmp_path / "out" / "final.mp4"

    captured: dict = {}

    def fake_run(cmd, cwd=None, capture_output=True, text=True, check=False):
        captured["cmd"] = cmd
        captured["cwd"] = cwd
        props_arg = [c for c in cmd if c.startswith("--props=")][0]
        props_file = Path(props_arg.split("=", 1)[1])
        captured["props"] = json.loads(props_file.read_text(encoding="utf-8"))
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        out_mp4.write_bytes(b"mp4bytes")
        return SimpleNamespace(returncode=0, stdout="Rendered", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)

    scenes = [
        SceneSpec(type="kinetic_text", title="Intro", start=0.0, end=1.5, icon="zap", body=["Point 1"]),
        SceneSpec(type="diagram", title="Pipeline", start=1.5, end=3.0, steps=["Voice", "Render"]),
    ]
    cfg = SoctraConfig(audio=AudioConfig(sfx_enabled=False))
    res = render_video(scenes, vr, out_mp4, title="Demo", video_dir=video_dir, config=cfg)

    assert res == out_mp4.resolve()
    assert captured["cwd"] == str(video_dir)
    assert captured["props"]["title"] == "Demo"
    assert len(captured["props"]["scenes"]) == 2
    assert len(captured["props"]["words"]) == 1
    assert not list((video_dir / "public").glob("staged_*"))
    assert not list(video_dir.glob("staged_props_*.json"))


def _render_with_capture(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    scenes: list[SceneSpec],
    theme_mode: str = "default",
) -> dict:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    vr = _fake_voice_result(tmp_path)
    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    out_mp4 = tmp_path / "out" / "final.mp4"
    captured: dict = {}

    def fake_run(cmd, cwd=None, capture_output=True, text=True, check=False):
        props_arg = [c for c in cmd if c.startswith("--props=")][0]
        captured["props"] = json.loads(Path(props_arg.split("=", 1)[1]).read_text(encoding="utf-8"))
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        out_mp4.write_bytes(b"mp4bytes")
        return SimpleNamespace(returncode=0, stdout="Rendered", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)
    cfg = SoctraConfig(audio=AudioConfig(sfx_enabled=False))
    render_video(scenes, vr, out_mp4, theme_mode=theme_mode, video_dir=video_dir, config=cfg, enforce_motion_rules=False)
    return captured


def test_diagram_and_stat_scenes_serialize_into_props(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    scenes = [
        SceneSpec(type="diagram", title="Flow", start=0.0, end=1.5, steps=["Link", "Soctra", "Transcript"]),
        SceneSpec(
            type="stat",
            title="Speed",
            start=1.5,
            end=3.0,
            stats=[{"label": "Cost", "value": 0, "prefix": "$"}, {"label": "Reels", "value": 30, "suffix": "/day"}],
        ),
    ]
    captured = _render_with_capture(tmp_path, monkeypatch, scenes)
    sent = captured["props"]["scenes"]
    assert sent[0]["type"] == "diagram"
    assert sent[0]["steps"] == ["Link", "Soctra", "Transcript"]
    assert sent[1]["type"] == "stat"
    assert sent[1]["stats"][1] == {"label": "Reels", "value": 30, "suffix": "/day"}


@pytest.mark.parametrize(
    "steps",
    [[], ["Only one"], ["a", "b", "c", "d", "e", "f", "g"], ["ok", "  "]],
)
def test_invalid_diagram_raises(tmp_path: Path, steps: list[str]) -> None:
    vr = _fake_voice_result(tmp_path)
    scenes = [SceneSpec(type="diagram", title="Bad", start=0.0, end=3.0, steps=steps)]
    with pytest.raises(SoctraError, match="diagram"):
        render_video(scenes, vr, tmp_path / "out.mp4")


@pytest.mark.parametrize(
    "stats",
    [
        [],
        [{"label": "No value"}],
        [{"label": "Text value", "value": "12"}],
        [{"label": "", "value": 3}],
        [{"label": "Bool", "value": True}],
        [{"label": f"s{i}", "value": i} for i in range(6)],
    ],
)
def test_invalid_stat_raises(tmp_path: Path, stats: list[dict]) -> None:
    vr = _fake_voice_result(tmp_path)
    scenes = [SceneSpec(type="stat", title="Bad", start=0.0, end=3.0, stats=stats)]
    with pytest.raises(SoctraError, match="stat"):
        render_video(scenes, vr, tmp_path / "out.mp4")


def test_unknown_scene_type_raises(tmp_path: Path) -> None:
    vr = _fake_voice_result(tmp_path)
    scenes = [SceneSpec(type="hologram", title="Nope", start=0.0, end=3.0)]
    with pytest.raises(SoctraError, match="Unsupported scene type"):
        render_video(scenes, vr, tmp_path / "out.mp4")


def test_style2_theme_and_layouts_serialize_into_props(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    scenes = [
        SceneSpec(
            type="kinetic_text",
            title="Zero **Paid APIs** Locally",
            start=0.0,
            end=1.5,
            layout="centered",
            mockup="browser",
            sublabel="local://soctra",
            body=["Built in Python"],
        ),
        SceneSpec(
            type="split",
            title="Cloud vs **Local**",
            start=1.5,
            end=3.0,
            compare_left=["Rate limits"],
            compare_right=["Zero fees"],
        ),
    ]
    captured = _render_with_capture(tmp_path, monkeypatch, scenes, theme_mode="style2")
    assert captured["props"]["themeMode"] == "style2"
    sent = captured["props"]["scenes"]
    assert sent[0]["layout"] == "centered"
    assert sent[0]["mockup"] == "browser"
    assert sent[0]["sublabel"] == "local://soctra"
    assert sent[1]["compareLeft"] == ["Rate limits"]
    assert sent[1]["compareRight"] == ["Zero fees"]
