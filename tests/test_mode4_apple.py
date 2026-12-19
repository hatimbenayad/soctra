from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

from soctra.apple_plan import load_apple_plan
from soctra.models import SoctraError, VoiceResult, VoiceSegment, WordTiming
from soctra.motion_check import MotionRuleError, validate_motion_rules
from soctra.sfx import SoundEntry, SoundEvent, plan_sound_cues
from soctra.video import SceneSpec, render_video


def _sample_apple_scenes() -> list[SceneSpec]:
    return [
        SceneSpec(
            type="apple_hero",
            title="Built for local speed.",
            badge="SOCTRA ENGINE",
            sublabel="Zero cloud APIs.",
            reveal_word="speed",
            start=0.0,
            end=3.0,
        ),
        SceneSpec(
            type="apple_stat",
            title="Zero Per Video",
            number=0,
            prefix="$",
            suffix="/VID",
            start=3.0,
            end=6.0,
        ),
        SceneSpec(
            type="apple_callout",
            title="Modular Architecture",
            callouts=[
                {"label": "faster-whisper VAD", "detail": "STT"},
                {"label": "Kokoro-82M CPU", "detail": "TTS"},
            ],
            start=6.0,
            end=9.2,
        ),
        SceneSpec(
            type="apple_compare",
            title="Cloud vs Local",
            compare_left=["Paid APIs", "Usage Limits"],
            compare_right=["Runs Locally", "100% Free"],
            start=9.2,
            end=12.4,
        ),
        SceneSpec(
            type="apple_mockup",
            title="One Command",
            command="soctra render-plan keynote.json",
            output=["[OK] Rendered 1080x1920"],
            start=12.4,
            end=15.6,
        ),
        SceneSpec(
            type="apple_outro",
            title="Soctra.",
            body=["github.com/hatimbenayad/soctra"],
            start=15.6,
            end=18.2,
        ),
    ]


def test_apple_motion_rules_accept_all_six_templates_and_calm_holds() -> None:
    scenes = _sample_apple_scenes()
    events = validate_motion_rules(scenes, total_duration=18.2, motion_profile="apple")
    kinds = {e.kind for e in events}
    assert "reveal" in kinds
    assert "transition" in kinds
    assert "number_count" in kinds
    assert "end_sting" in kinds


def test_default_motion_rules_still_strict_for_modes_1_and_2() -> None:
    long_sparse = [
        SceneSpec(type="big_number", title="Sparse", number=99, start=0.0, end=6.8),
    ]
    with pytest.raises(MotionRuleError):
        validate_motion_rules(long_sparse, total_duration=6.8, motion_profile="default")


def test_apple_sfx_profile_picks_only_soft_variants_and_throttles_micro_events(tmp_path: Path) -> None:
    wav = tmp_path / "dummy.wav"
    wav.write_bytes(b"RIFF")
    catalogue = [
        SoundEntry("whoosh-fast-soft", wav, "whoosh", ("soft",), 0.5, -20.0, 0.1, -3.0),
        SoundEntry("whoosh-fast-medium", wav, "whoosh", ("medium",), 0.5, -18.0, 0.1, -3.0),
        SoundEntry("click-tap-soft", wav, "click", ("soft",), 0.2, -22.0, 0.02, -3.0),
        SoundEntry("pop-small-in", wav, "pop", ("pop",), 0.2, -19.0, 0.02, -3.0),
        SoundEntry("sting-minimal-short", wav, "sting", ("minimal",), 0.8, -21.0, 0.05, -3.0),
    ]
    events = [
        SoundEvent("transition", 1.0),
        SoundEvent("element_appear", 1.2),
        SoundEvent("element_appear", 1.6),  # throttled (< 0.85s gap in apple profile)
        SoundEvent("element_appear", 2.3),
        SoundEvent("end_sting", 4.0),
    ]
    cues = plan_sound_cues(events, catalogue, voice_lufs=-18.0, sfx_relative_db=-15.0, density="low", profile="apple")
    ids = [c.entry.id for c in cues]
    assert "whoosh-fast-soft" in ids
    assert "click-tap-soft" in ids
    assert "sting-minimal-short" in ids
    assert "pop-small-in" not in ids
    assert len([c for c in cues if c.kind == "element_appear"]) == 2


def test_load_apple_plan_validates_fields_and_rejects_bad_fps(tmp_path: Path) -> None:
    plan_file = tmp_path / "plan.json"
    plan_file.write_text(
        json.dumps(
            {
                "title": "Soctra Keynote",
                "accent": "purple",
                "fps": 30,
                "scenes": [{"type": "apple_hero", "title": "Local Speed", "narration": "Fast local video."}],
            }
        ),
        encoding="utf-8",
    )
    plan = load_apple_plan(plan_file)
    assert plan.title == "Soctra Keynote"
    assert plan.accent == "purple"
    assert plan.fps == 30
    assert len(plan.scenes) == 1

    bad_file = tmp_path / "bad.json"
    bad_file.write_text(json.dumps({"fps": 45, "scenes": [{"type": "apple_hero", "title": "X"}]}), encoding="utf-8")
    with pytest.raises(SoctraError, match="30 or 60"):
        load_apple_plan(bad_file)


def test_render_video_stages_apple_props_and_optional_source_video(tmp_path: Path) -> None:
    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    audio = tmp_path / "voice.wav"
    audio.write_bytes(b"RIFF0000WAVE")
    timing = tmp_path / "voice.timing.json"
    timing.write_text(json.dumps({"total_duration": 3.0, "words": [{"word": "Speed", "start": 0.2, "end": 0.6}]}))
    src_mp4 = tmp_path / "talking.mp4"
    src_mp4.write_bytes(b"ftypmp42")
    out_mp4 = tmp_path / "out.mp4"

    voice_res = VoiceResult(
        audio_path=audio,
        sample_rate=24000,
        total_duration=3.0,
        language="a",
        voice="af_heart",
        segments=[
            VoiceSegment(index=0, text="Speed", start=0.0, end=3.0, duration=3.0, words=[WordTiming("Speed", 0.2, 0.6)])
        ],
        words=[WordTiming("Speed", 0.2, 0.6)],
        timing_json_path=timing,
    )
    captured_props: dict = {}

    def _fake_run(cmd, cwd, capture_output, text, check):
        props_arg = next(a for a in cmd if a.startswith("--props="))
        props_path = Path(props_arg.split("=", 1)[1])
        captured_props.update(json.loads(props_path.read_text(encoding="utf-8")))
        out_mp4.write_bytes(b"rendered-mp4")

        class _Proc:
            returncode = 0
            stdout = ""
            stderr = ""

        return _Proc()

    with (
        patch("soctra.video.shutil.which", return_value="npx"),
        patch("soctra.video.subprocess.run", side_effect=_fake_run),
    ):
        from soctra.models import AudioConfig, SoctraConfig

        cfg = SoctraConfig(audio=AudioConfig(sfx_enabled=False))
        res = render_video(
            scenes=[
                SceneSpec(
                    type="apple_hero",
                    title="Local Speed",
                    talking_head_mode="pip_top",
                    accent_color="blue",
                    start=0.0,
                    end=3.0,
                )
            ],
            voice_result=voice_res,
            output_path=out_mp4,
            title="Keynote",
            theme_mode="apple",
            video_dir=video_dir,
            config=cfg,
            fps=30,
            source_video=src_mp4,
            apple_accent="blue",
        )
    assert res == out_mp4.resolve()
    assert captured_props["themeMode"] == "apple"
    assert captured_props["fps"] == 30
    assert captured_props["appleAccent"] == "blue"
    assert captured_props["sourceVideo"].startswith("staged_vid_")
    assert captured_props["scenes"][0]["talkingHeadMode"] == "pip_top"
