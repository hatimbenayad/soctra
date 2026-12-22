from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw
import pytest

from soctra.image_prep import prepare_scene_image, remove_image_background
from soctra.models import SoctraConfig, SoctraError, VoiceResult, VoiceSegment, WordTiming
from soctra.motion_check import validate_motion_rules
from soctra.pipeline import ScriptScene, build_video_from_script
from soctra.video import SceneSpec, render_video


def _make_sample_rgb_image(path: Path) -> Path:
    """Create a 128x128 RGB PNG with a bright red square centered on a pure white background."""
    img = Image.new("RGB", (128, 128), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle((36, 36, 92, 92), fill=(220, 48, 42))
    img.save(path, format="PNG")
    return path


def _sample_visual_scenes(img_path: Path) -> list[SceneSpec]:
    return [
        SceneSpec(
            type="visual_hero",
            title="Nano Banana Visuals",
            badge="MODE 6",
            image_path=img_path,
            image_mode="cutout",
            start=0.0,
            end=3.0,
        ),
        SceneSpec(
            type="visual_spotlight",
            title="Zero Background Cutouts",
            body=["Generated locally", "Transparent RGBA PNG"],
            image_path=img_path,
            image_mode="cutout",
            start=3.0,
            end=6.0,
        ),
        SceneSpec(
            type="visual_stat",
            title="Modes Ready",
            number=6,
            image_path=img_path,
            image_mode="cutout",
            start=6.0,
            end=9.0,
        ),
        SceneSpec(
            type="visual_compare",
            title="Plain Slides vs Visual Story",
            before=["Static text box"],
            after=["Custom topic art"],
            image_path=img_path,
            image_mode="framed",
            start=9.0,
            end=12.0,
        ),
        SceneSpec(
            type="visual_gallery",
            title="Every Scene Matched",
            steps=["Topic", "Generate", "Cutout", "Render"],
            image_path=img_path,
            image_mode="framed",
            start=12.0,
            end=15.0,
        ),
        SceneSpec(
            type="visual_cta",
            title="Try Mode 6 Now",
            body=["github.com/hatimbenayad/soctra"],
            image_path=img_path,
            image_mode="cutout",
            start=15.0,
            end=18.0,
        ),
    ]


def test_remove_image_background_floodfill_creates_transparent_rgba(tmp_path: Path) -> None:
    src = _make_sample_rgb_image(tmp_path / "hero.png")
    out = remove_image_background(src, method="floodfill", cache_dir=tmp_path / "cache")

    assert out.is_file()
    with Image.open(out) as im:
        assert im.mode == "RGBA"
        arr = np.asarray(im)
        # Outer white border is transparent (alpha == 0)
        assert arr[4, 4, 3] == 0
        assert arr[120, 120, 3] == 0
        # Center red subject stays completely opaque (alpha == 255)
        assert arr[64, 64, 3] == 255

    # Cache hit returns identical path when cache_dir is used
    out_cached = prepare_scene_image(src, remove_background=True, cache_dir=tmp_path / "cache", method="floodfill")
    assert out_cached == out


def test_missing_scene_image_raises_soctra_error(tmp_path: Path) -> None:
    with pytest.raises(SoctraError, match="not found"):
        prepare_scene_image(tmp_path / "does_not_exist.png")


def test_mode6_motion_rules_accept_all_6_visual_templates(tmp_path: Path) -> None:
    src = _make_sample_rgb_image(tmp_path / "hero.png")
    events = validate_motion_rules(_sample_visual_scenes(src), total_duration=18.0)
    kinds = {e.kind for e in events}
    assert {"reveal", "transition", "number_count", "element_appear", "end_sting"}.issubset(kinds)


def test_mode6_render_video_stages_and_cleans_scene_images(tmp_path: Path) -> None:
    img = _make_sample_rgb_image(tmp_path / "scene.png")
    wav = tmp_path / "voice.wav"
    wav.write_bytes(b"RIFF" + b"\x00" * 64)
    timing = tmp_path / "voice.timing.json"
    timing.write_text(
        json.dumps(
            {
                "total_duration": 6.0,
                "words": [
                    {"word": "Visual", "start": 0.1, "end": 0.6},
                    {"word": "story", "start": 3.1, "end": 3.7},
                ],
            }
        ),
        encoding="utf-8",
    )
    vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=6.0,
        language="a",
        voice="af_heart",
        segments=[
            VoiceSegment(0, "Visual hook", 0.0, 3.0, 3.0, []),
            VoiceSegment(1, "Visual spotlight", 3.0, 6.0, 3.0, []),
        ],
        words=[WordTiming("Visual", 0.1, 0.6), WordTiming("story", 3.1, 3.7)],
        timing_json_path=timing,
    )

    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    captured_props: dict = {}

    def fake_run(cmd, cwd=None, **kwargs):
        props_arg = [c for c in cmd if str(c).startswith("--props=")][0]
        props_file = Path(props_arg.split("=", 1)[1])
        captured_props.update(json.loads(props_file.read_text(encoding="utf-8")))
        staged_name = captured_props["scenes"][0]["imagePath"]
        assert staged_name.startswith("staged_img_")
        assert (Path(cwd) / "public" / staged_name).is_file()
        Path(cmd[5]).write_bytes(b"mp4")

        class _Proc:
            returncode = 0
            stdout = ""
            stderr = ""

        return _Proc()

    scenes = [
        SceneSpec(type="visual_hero", title="Hook", image_path=img, image_mode="cutout", start=0.0, end=3.0),
        SceneSpec(type="visual_cta", title="Done", image_path=img, image_mode="framed", body=["soctra"], start=3.0, end=6.0),
    ]
    cfg = SoctraConfig()
    cfg.audio.sfx_enabled = False

    with (
        patch("shutil.which", return_value="/usr/bin/npx"),
        patch("subprocess.run", side_effect=fake_run),
    ):
        out = render_video(
            scenes,
            vr,
            tmp_path / "out.mp4",
            theme_mode="mode6",
            video_dir=video_dir,
            config=cfg,
        )

    assert out.is_file()
    assert captured_props["themeMode"] == "mode6"
    assert captured_props["scenes"][0]["imageMode"] == "cutout"
    # Verify temporary staged images were cleaned up
    assert list((video_dir / "public").glob("staged_img_*")) == []


def test_build_video_from_script_mode6_runs_remove_background(tmp_path: Path) -> None:
    src = _make_sample_rgb_image(tmp_path / "raw_banana.png")
    wav = tmp_path / "short.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "short.timing.json"
    timing.write_text(json.dumps({"total_duration": 6.0, "words": []}), encoding="utf-8")
    fake_vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=6.0,
        language="a",
        voice="af_heart",
        segments=[
            VoiceSegment(0, "Scene one.", 0.0, 3.0, 3.0, []),
            VoiceSegment(1, "Scene two.", 3.0, 6.0, 3.0, []),
        ],
        words=[],
        timing_json_path=timing,
    )

    recorded_scenes: list[SceneSpec] = []

    def fake_render(scenes, vr, out_path, **kwargs):
        recorded_scenes.extend(scenes)
        Path(out_path).write_bytes(b"mp4")
        return Path(out_path)

    cfg = SoctraConfig(cache_dir=tmp_path / "cache")
    scenes = [
        ScriptScene(
            type="visual_hero",
            title="Cutout Hero",
            narration="Scene one.",
            image_path=src,
            image_mode="cutout",
            remove_background=True,
        ),
        ScriptScene(
            type="visual_cta",
            title="CTA",
            narration="Scene two.",
            image_path=src,
            image_mode="framed",
            remove_background=False,
        ),
    ]

    with (
        patch("soctra.pipeline.synthesize_voice", return_value=fake_vr),
        patch("soctra.pipeline.render_video", side_effect=fake_render),
        patch("soctra.pipeline.extract_interval_frames", return_value=[]),
        patch("soctra.image_prep.remove_image_background", side_effect=lambda p, **kw: remove_image_background(p, **{**kw, "method": "floodfill"})),
    ):
        res = build_video_from_script(
            "Mode 6 Test",
            scenes,
            "caption",
            tmp_path / "out",
            theme_mode="mode6",
            config=cfg,
            verify_motion=False,
        )

    assert res.video_path.is_file()
    assert Path(recorded_scenes[0].image_path).name.endswith("_nobg.png")
    assert Path(recorded_scenes[1].image_path) == src
