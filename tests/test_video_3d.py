import json
from pathlib import Path
from types import SimpleNamespace
import pytest

from soctra.config import load_config
from soctra.models import ConfigError, SoctraError, ToolMissingError, VoiceResult, WordTiming
from soctra.video_3d import blender_render_settings, generate_word_highlight_ass, render_blender_3d_video


def test_blender_config_and_render_settings(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text('[blender]\nwidth = 1080\nheight = 1920\nfps = 30\nrender_dir = "out/3d"\n', encoding="utf-8")
    cfg = load_config(config_path=toml_path)
    settings = blender_render_settings(cfg)
    assert settings["width"] == 1080
    assert settings["height"] == 1920
    assert settings["fps"] == 30
    assert Path(str(settings["render_dir"])) == Path("out/3d")

    bad_toml = tmp_path / "bad.toml"
    bad_toml.write_text("[blender]\nfps = 0\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="fps"):
        load_config(config_path=bad_toml)


def _sample_voice(tmp_path: Path) -> VoiceResult:
    wav = tmp_path / "voice.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "voice.timing.json"
    words = [
        {"word": "Blender", "start": 0.0, "end": 0.5},
        {"word": "three", "start": 0.5, "end": 0.9},
        {"word": "D", "start": 0.9, "end": 1.2},
    ]
    timing.write_text(json.dumps({"total_duration": 1.5, "words": words}), encoding="utf-8")
    return VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=1.5,
        language="a",
        voice="af_heart",
        segments=[],
        words=[WordTiming(**w) for w in words],
        timing_json_path=timing,
    )


def test_generate_word_highlight_ass_writes_karaoke_events(tmp_path: Path) -> None:
    ass_path = tmp_path / "captions.ass"
    words = [WordTiming("Hello", 0.0, 0.4), WordTiming("world", 0.4, 0.9)]
    out = generate_word_highlight_ass(words, ass_path)
    assert out == ass_path
    content = ass_path.read_text(encoding="utf-8")
    assert "PlayResX: 1080" in content
    assert "PlayResY: 1920" in content
    assert r"{\kf40}Hello" in content
    assert r"{\kf50}world" in content


def test_render_blender_3d_missing_ffmpeg_raises(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: None)
    clip = tmp_path / "clip.mp4"
    clip.write_bytes(b"mp4")
    vr = _sample_voice(tmp_path)
    with pytest.raises(ToolMissingError, match="ffmpeg"):
        render_blender_3d_video(clip, vr, tmp_path / "out.mp4")


def test_render_blender_3d_empty_frames_dir_raises(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    frames_dir = tmp_path / "frames"
    frames_dir.mkdir()
    vr = _sample_voice(tmp_path)
    with pytest.raises(SoctraError, match="PNG frames"):
        render_blender_3d_video(frames_dir, vr, tmp_path / "out.mp4")


def test_render_blender_3d_clip_and_frames_invoke_ffmpeg(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    vr = _sample_voice(tmp_path)
    cmds: list[list[str]] = []

    def fake_run(cmd, *args, **kwargs):
        cmds.append(cmd)
        Path(cmd[-1]).write_bytes(b"finalmp4")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)

    clip = tmp_path / "clip.mp4"
    clip.write_bytes(b"mp4")
    out1 = render_blender_3d_video(clip, vr, tmp_path / "out1.mp4", burn_captions=True)
    assert out1.is_file()
    assert "1080:1920" in " ".join(cmds[0])
    assert not (tmp_path / "out1.ass").exists()

    frames_dir = tmp_path / "frames"
    frames_dir.mkdir()
    (frames_dir / "frame_0001.png").write_bytes(b"png")
    out2 = render_blender_3d_video(frames_dir, vr, tmp_path / "out2.mp4", burn_captions=False)
    assert out2.is_file()
    assert "-framerate" in cmds[1]
