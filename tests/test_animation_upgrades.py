from __future__ import annotations

import json
import shutil
import subprocess
import wave
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from PIL import Image, ImageDraw
import pytest

from soctra.audio_envelope import (
    compute_audio_envelope,
    find_word_timestamp,
    resolve_scene_payload_anchors,
)
from soctra.image_prep import generate_depth_map, prepare_layered_parallax
from soctra.models import AudioConfig, SoctraConfig, SoctraError, VoiceResult, VoiceSegment, WordTiming
from soctra.motion_check import (
    MotionAuditReport,
    audit_rendered_motion,
    generate_contact_sheet,
    validate_motion_rules,
)
from soctra.pipeline import ScriptScene, build_video_from_script
from soctra.video import VALID_SCENE_TYPES, SceneSpec, render_video
from soctra.voice_studio.audio import SUPPORTED_AUDIO_EXTENSIONS, validate_audio_file


def _write_tone_wav(path: Path, duration_sec: float = 2.0, sr: int = 24000) -> Path:
    t = np.linspace(0, duration_sec, int(sr * duration_sec), endpoint=False, dtype=np.float32)
    # Silence in first 0.5s, loud speech-like burst in 0.5..1.5s, quiet tail
    amp = np.where((t >= 0.5) & (t <= 1.5), 0.5, 0.0).astype(np.float32)
    samples = amp * np.sin(2 * np.pi * 320 * t)
    pcm16 = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())
    return path


def _make_subject_png(path: Path) -> Path:
    img = Image.new("RGB", (160, 160), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse((42, 34, 118, 126), fill=(36, 98, 224))
    img.save(path, format="PNG")
    return path


def test_compute_audio_envelope_tracks_silence_and_speech(tmp_path: Path) -> None:
    wav = _write_tone_wav(tmp_path / "env.wav", duration_sec=2.0)
    env = compute_audio_envelope(wav, fps=30, total_duration=2.0)
    assert len(env) == 60
    assert all(0.0 <= v <= 1.0 for v in env)
    # Early silent frames stay near 0; active middle frames rise cleanly.
    assert max(env[:10]) < 0.05
    assert max(env[20:42]) > 0.7


def test_resolve_scene_payload_anchors_english_and_arabic() -> None:
    words = [
        WordTiming("Have", 0.5, 0.8),
        WordTiming("you", 0.8, 1.0),
        WordTiming("seen", 1.0, 1.3),
        WordTiming("GameSweep", 1.3, 1.9),
        WordTiming("مرحبا", 2.2, 2.7),
        WordTiming("بزاف", 2.7, 3.2),
    ]
    assert find_word_timestamp(words, "gamesweep", window_start=0.0, window_end=2.5) == 1.3
    assert find_word_timestamp(words, "مَرْحَبًا", window_start=2.0, window_end=3.5) == 2.2

    payload = {
        "type": "custom_motion",
        "title": "Demo",
        "triggerWord": "GameSweep",
        "callouts": [{"label": "Shield", "x": 0.5, "y": 0.4, "atWord": "seen"}],
        "insertLines": [{"afterLine": 1, "text": "x = 1", "atWord": "GameSweep"}],
        "motionTracks": [{"kind": "particle_burst", "atWord": "بزاف"}],
    }
    resolved = resolve_scene_payload_anchors(payload, words, scene_start=0.5, scene_end=3.5)
    assert resolved["revealTime"] == 1.3
    assert resolved["callouts"][0]["atSec"] == pytest.approx(0.5)
    assert resolved["insertLines"][0]["delaySec"] == pytest.approx(0.8)
    assert resolved["motionTracks"][0]["atSec"] == pytest.approx(2.2)


def test_generate_depth_map_and_layered_parallax_local_fallback(tmp_path: Path) -> None:
    src = _make_subject_png(tmp_path / "hero.png")
    depth = generate_depth_map(src, method="heuristic", cache_dir=tmp_path / "cache")
    assert depth.is_file()
    with Image.open(depth) as im:
        assert im.mode == "L"
        arr = np.asarray(im)
        # Foreground blue circle at center should have higher depth than outer white corner.
        assert float(arr[80, 80]) > float(arr[8, 8])

    bundle = prepare_layered_parallax(src, cache_dir=tmp_path / "layers", bg_method="floodfill", depth_method="heuristic")
    assert bundle.foreground_path.is_file()
    assert bundle.background_path.is_file()
    assert bundle.depth_map_path.is_file()
    with Image.open(bundle.foreground_path) as fg:
        assert fg.mode == "RGBA"
        assert np.asarray(fg)[4, 4, 3] == 0
        assert np.asarray(fg)[80, 80, 3] == 255


def test_custom_motion_scene_validates_and_stages_layers_and_envelope(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert "custom_motion" in VALID_SCENE_TYPES
    wav = _write_tone_wav(tmp_path / "voice.wav", duration_sec=3.0)
    timing = tmp_path / "voice.timing.json"
    timing.write_text(
        json.dumps(
            {
                "total_duration": 3.0,
                "words": [{"word": "Boom", "start": 1.1, "end": 1.5}],
            }
        ),
        encoding="utf-8",
    )
    vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=3.0,
        language="en",
        voice="af_heart",
        segments=[VoiceSegment(0, "Boom", 0.0, 3.0, 3.0, [WordTiming("Boom", 1.1, 1.5)])],
        words=[WordTiming("Boom", 1.1, 1.5)],
        timing_json_path=timing,
    )
    img = _make_subject_png(tmp_path / "layer.png")
    depth = generate_depth_map(img, method="heuristic", cache_dir=tmp_path / "cache")

    scenes = [
        SceneSpec(
            type="custom_motion",
            title="Composable Scene",
            start=0.0,
            end=3.0,
            layers=[{"path": str(img), "depth": 0.7, "mode": "cutout"}],
            depth_map_path=depth,
            camera_focus={"x": 0.52, "y": 0.44, "zoom": 1.08},
            motion_tracks=[
                {"kind": "kinetic_phrase", "atSec": 0.05, "text": "Live **motion**"},
                {"kind": "particle_burst", "atWord": "Boom"},
            ],
        )
    ]
    events = validate_motion_rules(scenes, total_duration=3.0)
    assert any(e.kind == "reveal" for e in events)
    assert any(e.kind == "keyword_pop" for e in events)

    video_dir = tmp_path / "video"
    (video_dir / "node_modules").mkdir(parents=True)
    captured: dict = {}

    def fake_run(cmd, cwd=None, capture_output=True, text=True, check=False):
        props_arg = [c for c in cmd if c.startswith("--props=")][0]
        captured.update(json.loads(Path(props_arg.split("=", 1)[1]).read_text(encoding="utf-8")))
        public = Path(cwd) / "public"
        assert (public / captured["scenes"][0]["layers"][0]["path"]).is_file()
        assert (public / captured["scenes"][0]["depthMapPath"]).is_file()
        out_mp4 = Path(cmd[cmd.index("ExplainerVideo") + 1])
        out_mp4.write_bytes(b"mp4")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr("subprocess.run", fake_run)

    cfg = SoctraConfig(audio=AudioConfig(sfx_enabled=False))
    render_video(scenes, vr, tmp_path / "out.mp4", video_dir=video_dir, config=cfg)

    assert len(captured["audioEnvelope"]) == 90
    assert captured["scenes"][0]["motionTracks"][1]["atSec"] == pytest.approx(1.1)
    assert captured["scenes"][0]["layers"][0]["path"].startswith("staged_layer_")
    assert captured["scenes"][0]["depthMapPath"].startswith("staged_depth_")
    assert captured["scenes"][0]["cameraFocus"]["zoom"] == pytest.approx(1.08)
    # All staged files cleaned up after render
    assert list((video_dir / "public").glob("staged_layer_*")) == []
    assert list((video_dir / "public").glob("staged_depth_*")) == []


def test_audit_rendered_motion_detects_foreground_dead_zone_behind_moving_border(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    frames = [tmp_path / f"frame_{i:04d}.jpg" for i in range(1, 7)]
    for f in frames:
        f.write_bytes(b"jpg")

    mapping: dict[Path, np.ndarray] = {}
    for i, f in enumerate(frames):
        arr = np.full((192, 108), 20.0, dtype=np.float32)
        # Animated outer border only; center foreground stays frozen for 2.5s!
        arr[:20, :] = float(i * 40)
        mapping[f] = arr

    monkeypatch.setattr("soctra.motion_check._decode_frame_luma", lambda p, width=108, height=192: mapping[p].ravel())
    report = audit_rendered_motion(frames, interval_sec=0.5, min_mean_abs_diff=0.25, min_foreground_diff=0.16, max_dead_zone_sec=1.5)
    assert isinstance(report, MotionAuditReport)
    assert report.passed is False
    assert report.dead_zones == [(0.0, 2.5)]
    assert any("dead zone" in issue.lower() for issue in report.issues)


def test_generate_contact_sheet_builds_labeled_jpeg_grid(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mp4 = tmp_path / "demo.mp4"
    mp4.write_bytes(b"mp4")
    monkeypatch.setattr("shutil.which", lambda name: "/usr/bin/ffmpeg")

    def fake_run(cmd, *args, **kwargs):
        out_tile = Path(cmd[-1])
        Image.new("RGB", (320, 569), (60, 100, 180)).save(out_tile, format="JPEG")
        return SimpleNamespace(returncode=0, stdout="10.0\n", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)
    sheet = generate_contact_sheet(
        mp4,
        tmp_path / "sheet.jpg",
        scenes=[
            SceneSpec(type="kinetic_text", title="One", start=0.0, end=5.0, icon="zap"),
            SceneSpec(type="big_number", title="Two", start=5.0, end=10.0, number=42),
        ],
        cols=2,
        rows=2,
        tile_width=160,
        total_duration=10.0,
    )
    assert sheet.is_file()
    with Image.open(sheet) as im:
        assert im.width > 320 and im.height > 560
        arr = np.asarray(im)
        # Ensure real tiles were pasted (not just the blank navy canvas).
        assert float(arr[:, :, 2].mean()) > 80.0

    # Must fail loudly rather than writing a blank contact sheet when zero tiles extract.
    monkeypatch.setattr(
        "subprocess.run",
        lambda *a, **kw: SimpleNamespace(returncode=1, stdout="", stderr="boom"),
    )
    with pytest.raises(SoctraError, match="Failed to extract any contact sheet tiles"):
        generate_contact_sheet(mp4, tmp_path / "bad.jpg", cols=2, rows=2, tile_width=160, total_duration=10.0)


def test_voice_studio_accepts_audio_only_mp4_and_rejects_silent_video_mp4(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert ".mp4" in SUPPORTED_AUDIO_EXTENSIONS
    mp4 = tmp_path / "memo.mp4"
    mp4.write_bytes(b"ftypmp42")

    monkeypatch.setattr("shutil.which", lambda name: "/usr/bin/ffprobe")
    monkeypatch.setattr(
        "subprocess.run",
        lambda *a, **kw: SimpleNamespace(returncode=0, stdout="audio\n", stderr=""),
    )
    assert validate_audio_file(mp4) == mp4

    monkeypatch.setattr(
        "subprocess.run",
        lambda *a, **kw: SimpleNamespace(returncode=0, stdout="", stderr=""),
    )
    with pytest.raises(SoctraError, match="does not contain an audio stream"):
        validate_audio_file(mp4)


def test_pipeline_decouples_enforce_motion_rules_from_verify_motion_and_uses_025_for_default(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wav = tmp_path / "d.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "d.timing.json"
    timing.write_text("{}", encoding="utf-8")
    fake_vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=2.0,
        language="a",
        voice="af_heart",
        segments=[VoiceSegment(0, "Hi.", 0.0, 2.0, 2.0)],
        words=[],
        timing_json_path=timing,
    )
    seen: dict = {}
    monkeypatch.setattr("soctra.pipeline.synthesize_voice", lambda *a, **kw: fake_vr)

    def fake_render(scenes, vr, out_path, **kwargs):
        seen["enforce_motion_rules"] = kwargs.get("enforce_motion_rules")
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(b"mp4")
        return out_path

    monkeypatch.setattr("soctra.pipeline.render_video", fake_render)
    monkeypatch.setattr("soctra.pipeline.extract_interval_frames", lambda *a, **kw: [])
    monkeypatch.setattr(
        "soctra.pipeline.verify_rendered_motion",
        lambda frames, min_mean_abs_diff=0.5: seen.setdefault("threshold", min_mean_abs_diff) and [1.0],
    )
    monkeypatch.setattr("soctra.pipeline.generate_contact_sheet", lambda *a, **kw: tmp_path / "sheet.jpg")

    scenes = [ScriptScene(type="default_phone_scroll", title="Hi", narration="Hi.")]
    # verify_motion=False must NOT turn off enforce_motion_rules (so SFX keep working!).
    res = build_video_from_script("T", scenes, "Cap", tmp_path, verify_motion=False, enforce_motion_rules=True)
    assert seen["enforce_motion_rules"] is True
    assert res.contact_sheet_path == tmp_path / "sheet.jpg"

    # Default mode verify_motion=True uses 0.25 threshold (consistent with Modes 5, 6, 7).
    build_video_from_script("T", scenes, "Cap", tmp_path, verify_motion=True)
    assert seen["threshold"] == pytest.approx(0.25)


def test_multilingual_audio_reactive_viseme_and_motion_physics(tmp_path: Path) -> None:
    repo_root = Path(__file__).resolve().parent.parent
    video_dir = repo_root / "video"
    viseme_ts = video_dir / "src" / "utils" / "viseme.ts"
    node_bin = shutil.which("node")
    npx_bin = shutil.which("npx")
    assert node_bin and npx_bin

    compile_proc = subprocess.run(
        [
            npx_bin,
            "tsc",
            str(viseme_ts),
            "--module",
            "commonjs",
            "--target",
            "es2020",
            "--moduleResolution",
            "node",
            "--skipLibCheck",
            "--outDir",
            str(tmp_path),
        ],
        cwd=str(video_dir),
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    assert compile_proc.returncode == 0, compile_proc.stderr or compile_proc.stdout
    compiled_js = tmp_path / "viseme.js"
    script = f"""
const {{ pickVisemeIndex }} = require({json.dumps(str(compiled_js))});
console.log(JSON.stringify({{
  silent: pickVisemeIndex("hello", 0.3, 20, 0.01),
  loudOpen: pickVisemeIndex("hello", 0.3, 20, 0.95),
  arabic: [0.1, 0.4, 0.8].map((p) => pickVisemeIndex("مرحبا", p, 20, 0.8)),
  darija: [0.1, 0.4, 0.8].map((p) => pickVisemeIndex("بزاف", p, 20, 0.8)),
}}));
"""
    run_proc = subprocess.run([node_bin, "-e", script], capture_output=True, text=True, encoding="utf-8", check=False)
    assert run_proc.returncode == 0, run_proc.stderr
    data = json.loads(run_proc.stdout)
    assert data["silent"] == 18  # Low audio energy closes mouth naturally
    assert data["loudOpen"] != 18
    assert len(set(data["arabic"])) >= 2
    assert len(set(data["darija"])) >= 2
