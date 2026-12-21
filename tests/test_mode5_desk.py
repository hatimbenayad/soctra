from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

from soctra.apple_plan import load_apple_plan
from soctra.models import AudioConfig, SoctraConfig, VoiceResult, VoiceSegment, WordTiming
from soctra.motion_check import validate_motion_rules
from soctra.pipeline import ScriptScene, build_video_from_script
from soctra.sfx import SoundEntry, SoundEvent, plan_sound_cues
from soctra.video import SceneSpec, render_video


def _sample_desk_scenes() -> list[SceneSpec]:
    return [
        SceneSpec(
            type="desk_strike_swap",
            title="SOCTRA",
            before=["CLOUD APIS"],
            number=0,
            prefix="$",
            body=["Running on your PC for $0."],
            start=0.0,
            end=3.2,
        ),
        SceneSpec(
            type="desk_repo_card",
            title="hatimbenayad/soctra",
            body=["soctra/ — Python CLI", "video/ — Remotion templates"],
            sublabel="100% open-source local content engine",
            start=3.2,
            end=6.4,
        ),
        SceneSpec(
            type="desk_monitor",
            title="LOCAL TOOLS",
            badge="TOOL 1 · TRANSCRIBE",
            body=["YouTube & Reels", "faster-whisper VAD"],
            start=6.4,
            end=9.4,
        ),
        SceneSpec(
            type="desk_terminal_install",
            title="Terminal",
            steps=["Ctrl", "V"],
            command="pip install -e .",
            output=["[OK] Ready to run."],
            start=9.4,
            end=12.6,
        ),
        SceneSpec(
            type="desk_torn_paper",
            title="No Boilerplate",
            before=["git clone ...", "API_KEY=sk-..."],
            start=12.6,
            end=15.6,
        ),
        SceneSpec(
            type="desk_key_card",
            title="Zero Paid Keys",
            number=0,
            suffix="KEYS",
            command="SOCTRA_LOCAL=true",
            badge="FREE",
            start=15.6,
            end=18.6,
        ),
        SceneSpec(
            type="desk_fallback_diagram",
            title="Offline Ready",
            compare_left=["CLOUD API"],
            compare_right=["LOCAL CPU"],
            sublabel="no internet needed",
            start=18.6,
            end=21.8,
        ),
        SceneSpec(
            type="desk_social_cta",
            title="Get Soctra",
            reveal_word="SOCTRA",
            body=["github.com/hatimbenayad/soctra"],
            start=21.8,
            end=24.6,
        ),
    ]


def test_mode5_motion_rules_accept_all_8_desk_templates() -> None:
    events = validate_motion_rules(_sample_desk_scenes(), total_duration=24.6)
    kinds = {e.kind for e in events}
    assert {"reveal", "transition", "keystroke", "number_count", "end_sting"}.issubset(kinds)


def test_desk_sfx_profile_prefers_writing_marker_pen_and_keyboard_sounds(tmp_path: Path) -> None:
    wav = tmp_path / "s.wav"
    wav.write_bytes(b"RIFF")
    catalogue = [
        SoundEntry("writing-marker-draw", wav, "writing-and-drawing", ("marker",), 0.4, -20.0, 0.05, -3.0),
        SoundEntry("writing-pen-tick", wav, "writing-and-drawing", ("pen",), 0.15, -22.0, 0.01, -3.0),
        SoundEntry("keyboard-letter-soft", wav, "keyboard", ("key",), 0.12, -21.0, 0.01, -3.0),
        SoundEntry("swish-medium", wav, "swishes-and-zips", ("swish",), 0.35, -19.0, 0.08, -3.0),
        SoundEntry("notification-success-soft", wav, "notifications", ("ding",), 0.5, -20.0, 0.05, -3.0),
    ]
    events = [
        SoundEvent("reveal", 0.2),
        SoundEvent("transition", 1.5),
        SoundEvent("keystroke", 2.0),
        SoundEvent("element_appear", 2.6),
        SoundEvent("end_sting", 4.0),
    ]
    cues = plan_sound_cues(events, catalogue, voice_lufs=-18.0, profile="desk")
    ids = [c.entry.id for c in cues]
    assert "writing-marker-draw" in ids
    assert "keyboard-letter-soft" in ids
    assert "writing-pen-tick" in ids
    assert "swish-medium" in ids
    assert "notification-success-soft" in ids


def test_mode5_bumps_voice_speed_only_for_mode5_not_other_modes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    captured_speeds: dict[str, float] = {}
    wav = tmp_path / "v.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "v.timing.json"
    timing.write_text("{}", encoding="utf-8")

    def _fake_synth(texts, *, config, output_dir, stem, pause_ms_before=None):
        captured_speeds[stem] = config.voice.speed
        return VoiceResult(
            audio_path=wav,
            sample_rate=24000,
            total_duration=2.0,
            language="a",
            voice="af_heart",
            segments=[VoiceSegment(0, texts[0], 0.0, 2.0, 2.0, [WordTiming("Hi", 0.0, 0.5)])],
            words=[WordTiming("Hi", 0.0, 0.5)],
            timing_json_path=timing,
        )

    monkeypatch.setattr("soctra.pipeline.synthesize_voice", _fake_synth)
    monkeypatch.setattr("soctra.pipeline.render_video", lambda *a, **kw: tmp_path / "out.mp4")
    monkeypatch.setattr("soctra.pipeline.extract_interval_frames", lambda *a, **kw: [])
    monkeypatch.setattr("soctra.pipeline.verify_rendered_motion", lambda *a, **kw: [])

    scene = [ScriptScene(type="desk_strike_swap", title="SOCTRA", narration="Hello local world.")]
    build_video_from_script("M5", scene, "cap", tmp_path, stem="m5", theme_mode="mode5", config=SoctraConfig())
    build_video_from_script("M2", scene, "cap", tmp_path, stem="m2", theme_mode="style2", config=SoctraConfig())

    assert captured_speeds["m5"] == pytest.approx(1.07)
    assert captured_speeds["m2"] == pytest.approx(1.0)


def test_render_video_stages_mode5_and_optional_presenter_image(tmp_path: Path) -> None:
    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    audio = tmp_path / "voice.wav"
    audio.write_bytes(b"RIFF0000WAVE")
    timing = tmp_path / "voice.timing.json"
    timing.write_text(json.dumps({"total_duration": 3.0, "words": [{"word": "Local", "start": 0.2, "end": 0.6}]}))
    avatar = tmp_path / "avatar.png"
    avatar.write_bytes(b"\x89PNG\r\n\x1a\n")
    out_mp4 = tmp_path / "out.mp4"

    voice_res = VoiceResult(
        audio_path=audio,
        sample_rate=24000,
        total_duration=3.0,
        language="a",
        voice="af_heart",
        segments=[VoiceSegment(0, "Local", 0.0, 3.0, 3.0, [WordTiming("Local", 0.2, 0.6)])],
        words=[WordTiming("Local", 0.2, 0.6)],
        timing_json_path=timing,
    )
    captured: dict = {}

    def _fake_run(cmd, cwd, capture_output, text, check):
        props_path = Path(next(a for a in cmd if a.startswith("--props=")).split("=", 1)[1])
        captured.update(json.loads(props_path.read_text(encoding="utf-8")))
        out_mp4.write_bytes(b"mp4")

        class _P:
            returncode = 0
            stdout = ""
            stderr = ""

        return _P()

    with (
        patch("soctra.video.shutil.which", return_value="npx"),
        patch("soctra.video.subprocess.run", side_effect=_fake_run),
    ):
        render_video(
            scenes=[SceneSpec(type="desk_strike_swap", title="SOCTRA", before=["OLD"], start=0.0, end=3.0)],
            voice_result=voice_res,
            output_path=out_mp4,
            title="Desk",
            theme_mode="mode5",
            video_dir=video_dir,
            config=SoctraConfig(audio=AudioConfig(sfx_enabled=False)),
            presenter_image=avatar,
        )

    assert captured["themeMode"] == "mode5"
    assert captured["presenterImage"].startswith("staged_pres_")


def test_load_plan_supports_mode5_and_optional_presenter(tmp_path: Path) -> None:
    plan_file = tmp_path / "desk.json"
    plan_file.write_text(
        json.dumps(
            {
                "title": "Mode 5 Test",
                "theme_mode": "mode5",
                "scenes": [{"type": "desk_strike_swap", "title": "SOCTRA", "narration": "Local AI."}],
            }
        ),
        encoding="utf-8",
    )
    plan = load_apple_plan(plan_file)
    assert plan.theme_mode == "mode5"
    assert plan.presenter_image is None


def test_mode5_dynamic_subject_props_serialize_cleanly() -> None:
    scene = SceneSpec(
        type="desk_monitor",
        title="Rattle Contract Check",
        screen_kind="code",
        visual_kind="icon",
        ink_markup="circle",
        icon="shield",
        code="fn max(a: i64, b: i64) -> i64\nensures(res >= a && res >= b)",
        desk_meta={"callout": "PROOF VERIFIED • LINE 2", "status_tag": "ANTT"},
        start=0.0,
        end=3.5,
    )
    payload = scene.to_dict()
    assert payload["screenKind"] == "code"
    assert payload["visualKind"] == "icon"
    assert payload["inkMarkup"] == "circle"
    assert payload["deskMeta"]["callout"] == "PROOF VERIFIED • LINE 2"
