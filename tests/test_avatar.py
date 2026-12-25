from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from PIL import Image, ImageDraw

from soctra.avatar import load_avatar_meta, prepare_avatar_sheet
from soctra.config import load_config
from soctra.models import ConfigError, VoiceResult, VoiceSegment, WordTiming
from soctra.video import SceneSpec, render_video


def _make_fake_sprite_sheet(path: Path, cols: int = 2, rows: int = 2) -> Path:
    cell = 80
    im = Image.new("RGBA", (cols * cell, rows * cell), (255, 255, 255, 255))
    draw = ImageDraw.Draw(im)
    for r in range(rows):
        for c in range(cols):
            cx = c * cell + cell // 2
            cy = r * cell + cell // 2
            draw.ellipse((cx - 22, cy - 22, cx + 22, cy + 22), fill=(40, 30, 25, 255))
    im.save(path, format="PNG")
    return path


def test_prepare_avatar_sheet_and_meta_roundtrip(tmp_path: Path) -> None:
    src = _make_fake_sprite_sheet(tmp_path / "face.png", cols=2, rows=2)
    out_dir = tmp_path / "avatars"

    asset = prepare_avatar_sheet(src, output_dir=out_dir, cols=2, rows=2, cell_size=96, sticker_border_px=4)
    assert asset.sheet_path.is_file()
    assert asset.meta_path.is_file()
    assert load_avatar_meta(asset.sheet_path) == (2, 2)
    assert load_avatar_meta(tmp_path / "nonexistent.png") == (1, 1)

    with Image.open(asset.sheet_path) as out_im:
        assert out_im.size == (192, 192)
        assert out_im.mode == "RGBA"
        # Outer corner must be transparent after background removal
        assert out_im.getpixel((0, 0))[3] == 0


def test_avatar_config_toml_parsing_and_validation(tmp_path: Path) -> None:
    toml_file = tmp_path / "soctra.toml"
    toml_file.write_text(
        '[avatar]\nenabled = true\nimage = "myface.png"\ncols = 5\nrows = 4\n',
        encoding="utf-8",
    )
    cfg = load_config(toml_file)
    assert cfg.avatar.enabled is True
    assert cfg.avatar.image == Path("myface.png")
    assert cfg.avatar.cols == 5
    assert cfg.avatar.rows == 4

    bad = tmp_path / "bad.toml"
    bad.write_text("[avatar]\ncols = 0\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="cols"):
        load_config(bad)


def test_render_video_passes_avatar_grid_props(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    src = _make_fake_sprite_sheet(tmp_path / "face.png", cols=3, rows=2)
    asset = prepare_avatar_sheet(src, output_dir=tmp_path / "out_av", cols=3, rows=2, cell_size=64, sticker_border_px=2)

    audio = tmp_path / "v.wav"
    audio.write_bytes(b"RIFF\x00\x00\x00\x00WAVE")
    timing = tmp_path / "v.timing.json"
    timing.write_text(json.dumps({"total_duration": 3.0, "words": [{"word": "Hello", "start": 0.1, "end": 0.6}]}), encoding="utf-8")
    voice = VoiceResult(audio, 24000, 3.0, "a", "af_heart", [VoiceSegment(0, "Hello", 0.0, 3.0, 3.0)], [WordTiming("Hello", 0.1, 0.6)], timing)

    fake_video_dir = tmp_path / "video"
    (fake_video_dir / "node_modules").mkdir(parents=True)
    captured: dict = {}

    def fake_run(cmd, cwd=None, capture_output=True, text=True, check=False):
        props_arg = [a for a in cmd if str(a).startswith("--props=")][0]
        captured["props"] = json.loads(Path(str(props_arg).split("=", 1)[1]).read_text(encoding="utf-8"))
        Path(cmd[cmd.index("ExplainerVideo") + 1]).write_bytes(b"mp4")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("soctra.video.shutil.which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr("soctra.video.subprocess.run", fake_run)

    render_video(
        scenes=[SceneSpec(type="default_phone_scroll", title="Hi", start=0.0, end=3.0)],
        voice_result=voice,
        output_path=tmp_path / "out.mp4",
        video_dir=fake_video_dir,
        enforce_motion_rules=False,
        presenter_image=asset.sheet_path,
    )
    assert captured["props"]["avatarCols"] == 3
    assert captured["props"]["avatarRows"] == 2
