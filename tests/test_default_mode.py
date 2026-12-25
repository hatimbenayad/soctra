from __future__ import annotations

import inspect
import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from soctra.models import VoiceResult, VoiceSegment, WordTiming
from soctra.pipeline import build_video_from_script
from soctra.video import VALID_SCENE_TYPES, SceneSpec, render_video

DEFAULT_SCENE_TYPES = (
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
)


def test_default_mode_is_default_in_pipeline_and_video() -> None:
    assert inspect.signature(render_video).parameters["theme_mode"].default == "default"
    assert inspect.signature(build_video_from_script).parameters["theme_mode"].default == "default"
    for st in DEFAULT_SCENE_TYPES:
        assert st in VALID_SCENE_TYPES


def test_default_mode_serializes_props_and_optional_avatar(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    audio = tmp_path / "voice.wav"
    audio.write_bytes(b"RIFF\x00\x00\x00\x00WAVE")
    timing = tmp_path / "voice.timing.json"
    timing.write_text(
        json.dumps(
            {
                "total_duration": 6.0,
                "words": [
                    {"word": "Soctra", "start": 0.1, "end": 0.6},
                    {"word": "renders", "start": 0.7, "end": 1.2},
                ],
            }
        ),
        encoding="utf-8",
    )
    voice = VoiceResult(
        audio_path=audio,
        sample_rate=24000,
        total_duration=6.0,
        language="a",
        voice="af_heart",
        segments=[VoiceSegment(0, "Soctra renders locally.", 0.0, 6.0, 6.0)],
        words=[WordTiming("Soctra", 0.1, 0.6), WordTiming("renders", 0.7, 1.2)],
        timing_json_path=timing,
    )

    fake_video_dir = tmp_path / "video"
    (fake_video_dir / "node_modules").mkdir(parents=True)
    avatar = tmp_path / "my_face.png"
    avatar.write_bytes(b"\x89PNG\r\n\x1a\nfakepng")

    captured: dict = {}

    def fake_run(cmd, cwd=None, capture_output=True, text=True, check=False):
        props_arg = [a for a in cmd if str(a).startswith("--props=")][0]
        props_file = Path(str(props_arg).split("=", 1)[1])
        captured["props"] = json.loads(props_file.read_text(encoding="utf-8"))
        out_mp4 = Path(cmd[cmd.index("ExplainerVideo") + 1])
        out_mp4.write_bytes(b"fake-mp4")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("soctra.video.shutil.which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr("soctra.video.subprocess.run", fake_run)

    scenes = [
        SceneSpec(
            type="default_phone_scroll",
            title="Soctra runs",
            sublabel="100% locally.",
            start=0.0,
            end=3.0,
            steps=["Local TTS", "CC0 SFX", "9:16 Render"],
        ),
        SceneSpec(
            type="default_cta_tiles",
            title="Try it",
            sublabel="today.",
            badge="SOCTRA",
            invert=True,
            start=3.0,
            end=6.0,
        ),
    ]

    out = render_video(
        scenes=scenes,
        voice_result=voice,
        output_path=tmp_path / "out.mp4",
        title="Default Mode Test",
        video_dir=fake_video_dir,
        enforce_motion_rules=False,
        presenter_image=avatar,
    )
    assert out.is_file()
    props = captured["props"]
    assert props["themeMode"] == "default"
    assert props["presenterImage"].startswith("staged_pres_")
    assert props["scenes"][0]["type"] == "default_phone_scroll"
    assert props["scenes"][1]["invert"] is True


def test_default_mode_skill_exists() -> None:
    skill = Path(".agents/skills/default-mode/SKILL.md")
    assert skill.is_file()
    text = skill.read_text(encoding="utf-8")
    assert "presenter_image" in text
    assert "default_phone_scroll" in text
