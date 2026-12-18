from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

from soctra.director_3d import (
    VALID_3D_ACTIONS,
    VALID_3D_EMOTIONS,
    VALID_3D_ENVIRONMENTS,
    VALID_3D_SHOTS,
    Cartoon3DConfig,
    CharacterActionState,
    CharacterDef,
    PropDef,
    PropState,
    Scene3DDirective,
    build_cartoon3d_plan,
    infer_environment_for_topic,
    validate_cartoon3d_plan,
)
from soctra.models import AudioConfig, SoctraConfig, SoctraError, VoiceResult, WordTiming
from soctra.video import SceneSpec, render_video


def _sample_voice(tmp_path: Path) -> VoiceResult:
    wav = tmp_path / "voice.wav"
    wav.write_bytes(b"RIFF0000WAVEfmt ")
    timing = tmp_path / "voice.timing.json"
    words = [
        {"word": "A", "start": 0.0, "end": 0.2},
        {"word": "virus", "start": 0.25, "end": 0.7},
        {"word": "enters", "start": 0.75, "end": 1.2},
        {"word": "your", "start": 1.25, "end": 1.55},
        {"word": "network.", "start": 1.6, "end": 2.1},
    ]
    timing.write_text(json.dumps({"total_duration": 4.2, "words": words}), encoding="utf-8")
    return VoiceResult(
        audio_path=wav,
        timing_json_path=timing,
        language="en",
        voice="af_heart",
        sample_rate=24000,
        total_duration=4.2,
        segments=[],
        words=[WordTiming(**w) for w in words],
    )


def test_infer_environment_covers_domains() -> None:
    assert infer_environment_for_topic("How a computer virus infects servers") == "network_world"
    assert infer_environment_for_topic("Building an AI coding lab with local GPUs") == "tech_lab"
    assert infer_environment_for_topic("Why ancient Rome built aqueduct roads") == "history_street"
    assert infer_environment_for_topic("How startups manage cash flow in office teams") == "office"
    assert infer_environment_for_topic("Chemistry experiment mixing glowing reagents") == "science_lab"
    assert infer_environment_for_topic("Students learning math in school") == "classroom"
    assert infer_environment_for_topic("Forest ecosystems and river trees") == "nature"


def test_build_cartoon3d_plan_produces_consistent_characters_and_props() -> None:
    scenes = [
        SceneSpec(type="kinetic_text", title="One virus stops everything", start=0.0, end=2.1, body=["Malware spreads fast"]),
        SceneSpec(type="diagram", title="How it hits the server", start=2.1, end=4.2, steps=["Click link", "Lock files"]),
    ]
    config, directives = build_cartoon3d_plan(
        title="How a computer virus spreads",
        scenes=scenes,
    )

    assert config.environment in VALID_3D_ENVIRONMENTS
    assert len(config.characters) >= 1
    assert len(config.props) >= 1
    assert len(directives) == len(scenes)
    # Every shot and emotion is valid
    for d in directives:
        assert d.camera_shot in VALID_3D_SHOTS
        assert d.speaker_id is None or any(c.id == d.speaker_id for c in config.characters)
        for cid, state in d.character_states.items():
            assert any(c.id == cid for c in config.characters)
            assert state.emotion in VALID_3D_EMOTIONS
            assert state.action in VALID_3D_ACTIONS

    # Passes validator cleanly
    validate_cartoon3d_plan(config, directives)


def test_validate_cartoon3d_rejects_unknown_character_and_missing_glb(tmp_path: Path) -> None:
    char = CharacterDef(id="hero", name="Nova", role="engineer")
    prop = PropDef(id="lock", kind="padlock", position=(0.0, 0.8, 0.0))
    cfg = Cartoon3DConfig(environment="tech_lab", characters=[char], props=[prop])

    bad_char_dir = [
        Scene3DDirective(
            camera_shot="closeup",
            camera_focus="character:ghost_char",
            speaker_id="ghost_char",
            character_states={"ghost_char": CharacterActionState(position=(0.0, 0.0, 0.0))},
        )
    ]
    with pytest.raises(SoctraError, match="Unknown character"):
        validate_cartoon3d_plan(cfg, bad_char_dir)

    missing_glb_cfg = Cartoon3DConfig(
        environment="tech_lab",
        characters=[char],
        props=[PropDef(id="custom", kind="glb", glb_file=str(tmp_path / "missing.glb"), position=(0.0, 0.0, 0.0))],
    )
    ok_dir = [Scene3DDirective(camera_shot="establishing", camera_focus="character:hero")]
    with pytest.raises(SoctraError, match="GLB model file not found"):
        validate_cartoon3d_plan(missing_glb_cfg, ok_dir)


def test_validate_cartoon3d_rejects_unknown_prop_attachment() -> None:
    char = CharacterDef(id="hero", name="Nova", role="engineer")
    cfg = Cartoon3DConfig(environment="office", characters=[char], props=[])
    bad_dir = [
        Scene3DDirective(
            camera_shot="medium",
            camera_focus="character:hero",
            prop_states={"missing_prop": PropState(attached_to="character:hero:right_hand")},
        )
    ]
    with pytest.raises(SoctraError, match="Unknown prop"):
        validate_cartoon3d_plan(cfg, bad_dir)


def test_render_video_3d_mode_builds_props_and_stages_glb(tmp_path: Path) -> None:
    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    (video_dir / "public").mkdir(parents=True)

    glb = tmp_path / "robot.glb"
    glb.write_bytes(b"glTF\x02\x00\x00\x00")

    voice = _sample_voice(tmp_path)
    char = CharacterDef(id="dev", name="Chip", role="engineer")
    prop = PropDef(id="bot_prop", kind="glb", glb_file=str(glb), position=(1.2, 0.0, 0.4))
    c3d = Cartoon3DConfig(environment="tech_lab", characters=[char], props=[prop])

    scenes = [
        SceneSpec(
            type="kinetic_text",
            title="Meet our local bot",
            start=0.0,
            end=2.1,
            body=["Built in 3D"],
            scene3d=Scene3DDirective(
                camera_shot="medium",
                camera_focus="character:dev",
                speaker_id="dev",
                character_states={
                    "dev": CharacterActionState(position=(0.0, 0.0, 0.0), emotion="happy", action="talk")
                },
            ).to_dict(),
        ),
        SceneSpec(
            type="diagram",
            title="It grabs the prop",
            start=2.1,
            end=4.2,
            steps=["Walk over", "Pick it up"],
            scene3d=Scene3DDirective(
                camera_shot="object_closeup",
                camera_focus="prop:bot_prop",
                speaker_id="dev",
                character_states={
                    "dev": CharacterActionState(
                        position=(0.0, 0.0, 0.0),
                        target_position=(0.9, 0.0, 0.2),
                        emotion="excited",
                        action="pickup",
                        target_prop_id="bot_prop",
                    )
                },
                prop_states={"bot_prop": PropState(attached_to="character:dev:right_hand", effect="pulse")},
            ).to_dict(),
        ),
    ]

    out_mp4 = tmp_path / "out.mp4"
    cfg = SoctraConfig(audio=AudioConfig(sfx_enabled=False, bgm_enabled=False))

    captured: dict[str, object] = {}

    def fake_run(cmd, cwd=None, capture_output=True, text=True, check=False):
        captured["cmd"] = cmd
        props_arg = next(a for a in cmd if a.startswith("--props="))
        props_file = Path(props_arg.split("=", 1)[1])
        captured["props"] = json.loads(props_file.read_text(encoding="utf-8"))
        # Verify staged glb exists during remotion render
        staged_glb_rel = captured["props"]["cartoon3d"]["props"][0]["glbFile"]
        assert (video_dir / "public" / staged_glb_rel).is_file()
        out_mp4.write_bytes(b"mp4data")

        class _Proc:
            returncode = 0
            stderr = ""
            stdout = ""

        return _Proc()

    with patch("shutil.which", return_value="C:/bin/tool.exe"), patch("subprocess.run", side_effect=fake_run):
        res = render_video(
            scenes,
            voice,
            out_mp4,
            title="3D Bot Test",
            theme_mode="3d",
            video_dir=video_dir,
            config=cfg,
            cartoon3d=c3d,
        )

    assert res == out_mp4.resolve()
    assert "--gl=angle" in captured["cmd"]
    assert captured["props"]["themeMode"] == "3d"
    assert captured["props"]["cartoon3d"]["environment"] == "tech_lab"
    # Temporary staged glb cleaned up afterwards
    staged_dirs = list((video_dir / "public").glob("models_*"))
    assert staged_dirs == []
