from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import numpy as np
from PIL import Image, ImageDraw
import pytest

from soctra.avatar import AvatarPack, _strip_outer_white_halo, prepare_avatar_pack, prepare_avatar_sheet
from soctra.config import load_config
from soctra.models import ConfigError, SoctraConfig, VoiceResult, VoiceSegment, WordTiming
from soctra.motion_check import CREATOR_SCENE_TYPES, HOOK_SCENE_TYPES, validate_motion_rules
from soctra.pipeline import ScriptScene, build_video_from_script
from soctra.sfx import _CREATOR_EVENT_VARIANT_POOLS
from soctra.video import VALID_SCENE_TYPES, SceneSpec, render_video

CREATOR_TEMPLATES = (
    "creator_meme_hook",
    "creator_title_bumper",
    "creator_ui_zoom",
    "creator_code_walkthrough",
    "creator_file_tree",
    "creator_split_reaction",
    "creator_outro_cta",
)


def _make_sheet(path: Path, cols: int, rows: int, cell: int = 160, with_hands: bool = False) -> Path:
    """Create a white-background sprite sheet; optionally add a torso + two detached hands + speckle."""
    img = Image.new("RGB", (cols * cell, rows * cell), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    for r in range(rows):
        for c in range(cols):
            x0, y0 = c * cell, r * cell
            draw.rectangle((x0 + 45, y0 + 50, x0 + 115, y0 + 145), fill=(200, 40, 40))
            if with_hands:
                # Detached hands well above 0.2% of cell area (256 px of 25600)
                draw.rectangle((x0 + 8, y0 + 40, x0 + 30, y0 + 72), fill=(40, 90, 210))
                draw.rectangle((x0 + 130, y0 + 40, x0 + 152, y0 + 72), fill=(40, 90, 210))
                # Tiny noise island below 0.2% of cell area
                draw.rectangle((x0 + 5, y0 + 5, x0 + 8, y0 + 8), fill=(90, 90, 90))
    img.save(path, format="PNG")
    return path


def _creator_scenes(media_path: Path) -> list[SceneSpec]:
    return [
        SceneSpec(
            type="creator_meme_hook",
            title="This bug is everywhere",
            start=0.0,
            end=3.0,
            media_path=media_path,
            stamp_text="REJECTED",
            avatar_pose="shocked",
            body=["reaction"],
        ),
        SceneSpec(
            type="creator_title_bumper",
            title="The Real Fix",
            sublabel="in 30 seconds",
            part_badge="PART 1",
            start=3.0,
            end=6.0,
            avatar_pose="pointing_both",
        ),
        SceneSpec(
            type="creator_ui_zoom",
            title="Open Settings",
            steps=["Dependencies", "Framework", "Build target"],
            start=6.0,
            end=9.0,
            avatar_pose="pointing_one",
        ),
        SceneSpec(
            type="creator_code_walkthrough",
            title="Add the factory",
            code="function make() {\n  return create();\n}",
            language="index.ts",
            badge="❌ without factory pattern",
            highlight_lines=[1, 2],
            insert_lines=[{"afterLine": 1, "text": "  const cfg = load();", "delaySec": 0.8}],
            code_annotations=[{"kind": "arrow", "line": 2, "label": "RETURN HERE", "delaySec": 0.5}],
            avatar_pose="thinking",
            start=9.0,
            end=13.0,
        ),
        SceneSpec(
            type="creator_file_tree",
            title="src/components",
            steps=["App.tsx", "Presenter.tsx", "CodeBlock.tsx"],
            sublabel="+3 more files",
            avatar_pose="shrug",
            start=13.0,
            end=16.0,
        ),
        SceneSpec(
            type="creator_split_reaction",
            title="Before and after",
            code="const a = 1;\nconst b = 2;\nconsole.log(a, b);",
            media_path=media_path,
            badge="STILL BROKEN",
            avatar_pose="facepalm",
            start=16.0,
            end=19.0,
        ),
        SceneSpec(
            type="creator_outro_cta",
            title="Follow for",
            part_badge="PART 2",
            sublabel="more dev breakdowns",
            avatar_pose="smirk",
            start=19.0,
            end=22.0,
        ),
    ]


def test_avatar_config_new_fields_parse_and_validate(tmp_path: Path) -> None:
    cfg_file = tmp_path / "soctra.toml"
    cfg_file.write_text(
        """
model_size = "tiny"
[avatar]
enabled = true
image = "head.png"
cols = 5
rows = 4
bodies_image = "bodies.png"
bodies_cols = 2
bodies_rows = 2
emotions_image = "emotions.png"
emotions_cols = 3
emotions_rows = 2
sticker_border_px = 0
""",
        encoding="utf-8",
    )
    cfg = load_config(cfg_file)
    assert cfg.avatar.bodies_image == Path("bodies.png")
    assert cfg.avatar.emotions_image == Path("emotions.png")
    assert (cfg.avatar.bodies_cols, cfg.avatar.bodies_rows) == (2, 2)
    assert (cfg.avatar.emotions_cols, cfg.avatar.emotions_rows) == (3, 2)
    assert cfg.avatar.sticker_border_px == 0

    # Defaults remain backward compatible
    default_cfg = SoctraConfig()
    assert default_cfg.avatar.bodies_cols == 2
    assert default_cfg.avatar.bodies_rows == 2
    assert default_cfg.avatar.emotions_cols == 3
    assert default_cfg.avatar.emotions_rows == 2
    assert default_cfg.avatar.sticker_border_px == 12

    for bad_field, bad_value in (
        ("bodies_cols", 0),
        ("bodies_rows", 0),
        ("emotions_cols", 0),
        ("emotions_rows", -1),
        ("sticker_border_px", -1),
        ("bodies_cols", True),
        ("sticker_border_px", False),
    ):
        overrides = {"avatar": {"enabled": True, bad_field: bad_value}}
        with pytest.raises(ConfigError, match=bad_field):
            load_config(cfg_file, overrides=overrides)


def test_prepare_avatar_sheet_keep_all_components_and_no_border_cache(tmp_path: Path) -> None:
    src = _make_sheet(tmp_path / "torso.png", 2, 2, with_hands=True)
    out = tmp_path / "sheets"

    kept = prepare_avatar_sheet(src, out, cols=2, rows=2, sticker_border_px=0, keep_all_components=True)
    with Image.open(kept.sheet_path) as im:
        arr = np.asarray(im.convert("RGBA"))
        alpha = arr[:, :, 3]
        blue_hands = (arr[:, :, 2] > 160) & (arr[:, :, 0] < 80) & (arr[:, :, 3] > 200)
        # Torso, left hand, right hand all survive; tiny corner speckle is removed.
        assert int((alpha[150:250, 120:200] > 200).sum()) > 1000  # torso
        assert int(blue_hands.sum()) > 400  # detached blue hands survive
        assert int((alpha[:8, :8] > 40).sum()) == 0  # tiny corner noise island
    meta = json.loads(kept.meta_path.read_text(encoding="utf-8"))
    assert meta["sticker_border_px"] == 0
    assert meta["keep_all_components"] is True
    assert meta["uniform_scale"] is False
    assert meta["align_v"] == "center"

    bordered = prepare_avatar_sheet(src, out, cols=2, rows=2, sticker_border_px=12, keep_all_components=True)
    assert bordered.sheet_path != kept.sheet_path  # cache does not collide

    largest_only = prepare_avatar_sheet(src, out, cols=2, rows=2, sticker_border_px=0, keep_all_components=False)
    with Image.open(largest_only.sheet_path) as im:
        arr = np.asarray(im.convert("RGBA"))
        blue_hands = (arr[:, :, 2] > 160) & (arr[:, :, 0] < 80) & (arr[:, :, 3] > 200)
        assert int((arr[:, :, 3][150:250, 120:200] > 200).sum()) > 1000  # torso
        assert int(blue_hands.sum()) == 0  # detached blue hands stripped in legacy mode


def test_uniform_scale_and_outer_white_halo_stripping(tmp_path: Path) -> None:
    src = Image.new("RGB", (320, 160), (255, 255, 255))
    draw = ImageDraw.Draw(src)
    draw.rectangle((20, 55, 140, 115), fill=(200, 40, 40))  # wide 120x60 in cell 0
    draw.rectangle((220, 35, 260, 85), fill=(200, 40, 40))  # narrow 40x50 in cell 1
    sheet_src = tmp_path / "poses.png"
    src.save(sheet_src, format="PNG")

    def _red_bbox(arr: np.ndarray, x0: int) -> tuple[int, int, int, int]:
        sub = arr[:, x0 : x0 + 320]
        mask = (sub[:, :, 0] > 150) & (sub[:, :, 1] < 80) & (sub[:, :, 3] > 200)
        ys, xs = np.nonzero(mask)
        assert len(ys) > 0
        return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())

    out = tmp_path / "uniform"
    top = prepare_avatar_sheet(
        sheet_src, out, cols=2, rows=1, sticker_border_px=0,
        keep_all_components=True, uniform_scale=True, align_v="top",
    )
    with Image.open(top.sheet_path) as im:
        arr = np.asarray(im.convert("RGBA"))
    x0, t0, x0_end, _ = _red_bbox(arr, 0)
    x1, t1, x1_end, _ = _red_bbox(arr, 320)
    wide_width = x0_end - x0 + 1
    narrow_width = x1_end - x1 + 1
    assert wide_width > 250
    assert abs(wide_width / narrow_width - 3.0) < 0.12  # 120/40 ratio preserved
    assert 12 <= t0 <= 18 and 12 <= t1 <= 18  # top-aligned at pad=14

    bottom = prepare_avatar_sheet(
        sheet_src, out, cols=2, rows=1, sticker_border_px=0,
        keep_all_components=True, uniform_scale=True, align_v="bottom",
    )
    assert bottom.sheet_path != top.sheet_path  # cache does not collide
    meta = json.loads(bottom.meta_path.read_text(encoding="utf-8"))
    assert meta["uniform_scale"] is True and meta["align_v"] == "bottom"
    with Image.open(bottom.sheet_path) as im:
        arr = np.asarray(im.convert("RGBA"))
    _, _, _, b0 = _red_bbox(arr, 0)
    _, _, _, b1 = _red_bbox(arr, 320)
    assert 302 <= b0 <= 308 and 302 <= b1 <= 308  # bottom-aligned at 320-pad=306

    # Baked white die-cut border + faint speckled outer rim removed; enclosed white kept.
    halo = Image.new("RGBA", (80, 80), (0, 0, 0, 0))
    draw = ImageDraw.Draw(halo)
    draw.rectangle((8, 8, 72, 72), outline=(210, 212, 215, 255), width=3)
    draw.rectangle((12, 12, 68, 68), fill=(255, 255, 255, 255))
    draw.rectangle((20, 20, 60, 60), outline=(20, 20, 20, 255), width=4)
    cleaned = np.asarray(_strip_outer_white_halo(halo).convert("RGBA"))
    alpha = cleaned[:, :, 3]
    assert alpha[40, 10] == 0  # faint speckled rim
    assert alpha[40, 16] == 0  # white sticker border
    assert alpha[40, 40] > 200  # enclosed white eye / teeth
    assert alpha[22, 40] > 200  # dark comic ink outline


def test_prepare_avatar_pack_prepares_available_sheets(tmp_path: Path) -> None:
    head = _make_sheet(tmp_path / "head.png", 2, 2)
    bodies = _make_sheet(tmp_path / "bodies.png", 2, 2, with_hands=True)
    emotions = _make_sheet(tmp_path / "emotions.png", 3, 2)
    out = tmp_path / "cache" / "avatars"

    pack = prepare_avatar_pack(
        output_dir=out,
        head_image=head,
        head_cols=2,
        head_rows=2,
        bodies_image=bodies,
        bodies_cols=2,
        bodies_rows=2,
        emotions_image=emotions,
        emotions_cols=3,
        emotions_rows=2,
        sticker_border_px=0,
        keep_all_components=True,
    )
    assert isinstance(pack, AvatarPack)
    assert pack.head is not None and (pack.head.cols, pack.head.rows) == (2, 2)
    assert pack.bodies is not None and (pack.bodies.cols, pack.bodies.rows) == (2, 2)
    assert pack.emotions is not None and (pack.emotions.cols, pack.emotions.rows) == (3, 2)
    assert "_b0_all_sheet.png" in pack.bodies.sheet_path.name

    missing = prepare_avatar_pack(output_dir=out, bodies_image=tmp_path / "absent.png")
    assert missing.head is None and missing.bodies is None and missing.emotions is None


def test_mode7_templates_and_motion_rules_including_stamp_and_sketch_events(tmp_path: Path) -> None:
    assert set(CREATOR_TEMPLATES).issubset(VALID_SCENE_TYPES)
    assert CREATOR_SCENE_TYPES == set(CREATOR_TEMPLATES)
    assert {"creator_meme_hook", "creator_title_bumper", "creator_ui_zoom", "creator_code_walkthrough"}.issubset(
        HOOK_SCENE_TYPES
    )
    assert "stamp_impact" in _CREATOR_EVENT_VARIANT_POOLS
    assert "sketch_draw" in _CREATOR_EVENT_VARIANT_POOLS

    media = tmp_path / "clip.png"
    media.write_bytes(b"png")
    scenes = _creator_scenes(media)
    events = validate_motion_rules(scenes, total_duration=22.0)
    kinds = {e.kind for e in events}
    assert {"reveal", "transition", "stamp_impact", "sketch_draw", "keystroke", "end_sting"}.issubset(kinds)


def test_render_video_mode7_stages_and_cleans_avatar_sheets_and_media(tmp_path: Path) -> None:
    media = tmp_path / "reaction.png"
    media.write_bytes(b"png")
    sheets_dir = tmp_path / "sheets"
    head = prepare_avatar_sheet(
        _make_sheet(tmp_path / "myface_head.png", 2, 2),
        sheets_dir,
        cols=2,
        rows=2,
        sticker_border_px=0,
        keep_all_components=True,
    ).sheet_path
    bodies = prepare_avatar_sheet(
        _make_sheet(tmp_path / "myface_bodies.png", 2, 2, with_hands=True),
        sheets_dir,
        cols=2,
        rows=2,
        sticker_border_px=0,
        keep_all_components=True,
    ).sheet_path
    emotions = prepare_avatar_sheet(
        _make_sheet(tmp_path / "myface_emotions.png", 3, 2),
        sheets_dir,
        cols=3,
        rows=2,
        sticker_border_px=0,
        keep_all_components=True,
    ).sheet_path

    wav = tmp_path / "voice.wav"
    wav.write_bytes(b"RIFF" + b"\x00" * 64)
    timing = tmp_path / "voice.timing.json"
    timing.write_text(json.dumps({"total_duration": 22.0, "words": []}), encoding="utf-8")
    vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=22.0,
        language="a",
        voice="af_heart",
        segments=[VoiceSegment(i, s.title, s.start, s.end, s.end - s.start, []) for i, s in enumerate(_creator_scenes(media))],
        words=[WordTiming("hello", 0.1, 0.5)],
        timing_json_path=timing,
    )

    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    captured: dict = {}
    staged_during_render: list[str] = []

    def fake_run(cmd, cwd=None, **kwargs):
        props_arg = [c for c in cmd if str(c).startswith("--props=")][0]
        props_file = Path(props_arg.split("=", 1)[1])
        captured.update(json.loads(props_file.read_text(encoding="utf-8")))
        public = Path(cwd) / "public"
        for name in (captured["avatarBodiesImage"], captured["avatarEmotionsImage"]):
            assert (public / name).is_file()
            staged_during_render.append(name)
        assert (public / captured["presenterImage"]).is_file()
        assert (public / captured["scenes"][0]["mediaPath"]).is_file()
        Path(cmd[5]).write_bytes(b"mp4")

        class _Proc:
            returncode = 0
            stdout = ""
            stderr = ""

        return _Proc()

    cfg = SoctraConfig()
    cfg.audio.sfx_enabled = False
    with (
        patch("shutil.which", return_value="/usr/bin/npx"),
        patch("subprocess.run", side_effect=fake_run),
    ):
        out = render_video(
            _creator_scenes(media),
            vr,
            tmp_path / "out.mp4",
            theme_mode="mode7",
            video_dir=video_dir,
            config=cfg,
            presenter_image=head,
            avatar_bodies_image=bodies,
            avatar_emotions_image=emotions,
        )

    assert out.is_file()
    assert captured["themeMode"] == "mode7"
    assert captured["avatarBodiesImage"].startswith("staged_bodies_")
    assert captured["avatarEmotionsImage"].startswith("staged_emotions_")
    assert (captured["avatarBodiesCols"], captured["avatarBodiesRows"]) == (2, 2)
    assert (captured["avatarEmotionsCols"], captured["avatarEmotionsRows"]) == (3, 2)
    assert captured["scenes"][0]["mediaPath"].startswith("staged_media_")
    assert captured["scenes"][0]["avatarPose"] == "shocked"
    assert captured["scenes"][3]["highlightLines"] == [1, 2]
    assert captured["scenes"][3]["insertLines"][0]["afterLine"] == 1
    assert captured["scenes"][3]["codeAnnotations"][0]["kind"] == "arrow"
    assert captured["scenes"][0]["stampText"] == "REJECTED"
    assert captured["scenes"][1]["partBadge"] == "PART 1"
    public = video_dir / "public"
    for name in staged_during_render:
        assert not (public / name).exists()
    assert list(public.glob("staged_media_*")) == []
    assert list(public.glob("staged_props_*")) == []


def test_build_video_from_script_mode7_auto_prepares_bodies_and_emotions(tmp_path: Path) -> None:
    head = _make_sheet(tmp_path / "myface.png", 2, 2)
    bodies = _make_sheet(tmp_path / "myface_bodies.png", 2, 2, with_hands=True)
    emotions = _make_sheet(tmp_path / "myface_emotions.png", 3, 2)

    cfg = SoctraConfig(cache_dir=tmp_path / "cache", output_dir=tmp_path / "out")
    cfg.avatar.enabled = True
    cfg.avatar.image = head
    cfg.avatar.cols = 2
    cfg.avatar.rows = 2
    cfg.avatar.bodies_image = bodies
    cfg.avatar.emotions_image = emotions

    wav = tmp_path / "short.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "short.timing.json"
    timing.write_text(json.dumps({"total_duration": 3.0, "words": []}), encoding="utf-8")
    fake_vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=3.0,
        language="a",
        voice="af_heart",
        segments=[VoiceSegment(0, "Hook line.", 0.0, 3.0, 3.0, [])],
        words=[],
        timing_json_path=timing,
    )
    recorded: dict = {}
    thresholds: list[float] = []

    def fake_render(scenes, vr, out_path, **kwargs):
        recorded.update(kwargs)
        recorded["scenes"] = scenes
        Path(out_path).write_bytes(b"mp4")
        return Path(out_path)

    with (
        patch("soctra.pipeline.synthesize_voice", return_value=fake_vr),
        patch("soctra.pipeline.render_video", side_effect=fake_render),
        patch("soctra.pipeline.extract_interval_frames", return_value=[]),
        patch("soctra.pipeline.verify_rendered_motion", side_effect=lambda frames, min_mean_abs_diff=0.0: thresholds.append(min_mean_abs_diff)),
    ):
        result = build_video_from_script(
            "Mode 7 Test",
            [ScriptScene(type="creator_meme_hook", title="Hook line", narration="Hook line.", avatar_pose="shocked")],
            "caption",
            tmp_path / "out",
            theme_mode="mode7",
            config=cfg,
        )

    assert result.video_path.is_file()
    assert recorded["theme_mode"] == "mode7"
    assert Path(recorded["presenter_image"]).name.endswith("_b0_all_sheet.png")
    assert Path(recorded["avatar_bodies_image"]).name.endswith("_b0_all_sheet.png")
    assert Path(recorded["avatar_emotions_image"]).name.endswith("_b0_all_sheet.png")
    assert "myface_bodies" in Path(recorded["avatar_bodies_image"]).name
    assert "myface_emotions" in Path(recorded["avatar_emotions_image"]).name
    assert recorded["scenes"][0].avatar_pose == "shocked"
    assert thresholds == [0.25]


def test_mode7_skill_documentation_present() -> None:
    skill = Path(__file__).resolve().parent.parent / ".agents" / "skills" / "mode7" / "SKILL.md"
    assert skill.is_file()
    text = skill.read_text(encoding="utf-8")
    assert 'name: mode7' in text
    assert 'theme_mode="mode7"' in text
    for name in CREATOR_TEMPLATES:
        assert name in text
    assert "prepare_avatar_pack" in text
