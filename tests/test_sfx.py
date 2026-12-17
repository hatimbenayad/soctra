import json
import wave
from pathlib import Path
import numpy as np
import pytest

from soctra.config import load_config
from soctra.models import ConfigError, ToolMissingError, WordTiming
from soctra.sfx import (
    SoundEntry,
    SoundEvent,
    load_sfx_catalogue,
    measure_audio_lufs,
    mix_video_audio,
    plan_sound_cues,
)


def _write_pcm_wav(path: Path, samples: np.ndarray, sample_rate: int = 48000, channels: int = 1) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm16.tobytes())


def _build_fake_sfx_kit(root: Path) -> Path:
    sounds = []
    specs = [
        ("whoosh-fast-medium", "whooshes", -20.5, 0.096, -3.0),
        ("whoosh-fast-soft", "whooshes", -24.0, 0.099, -2.0),
        ("swish-medium", "swishes-and-zips", -21.0, 0.076, -3.0),
        ("pop-small-in", "pops", -22.5, 0.011, -2.0),
        ("pop-medium-in", "pops", -22.5, 0.011, -2.0),
        ("click-tap-soft", "interface", -25.0, 0.009, -1.0),
        ("data-number-land", "data", -23.0, 0.011, -2.0),
        ("tone-ding-mid", "tones", -23.0, 0.0, -3.0),
        ("shimmer-short-soft", "shimmers", -25.0, 0.011, -3.0),
    ]
    for sid, cat, lufs, sync_at, duck in specs:
        rel = f"sounds/{cat}/{sid}.wav"
        t = np.linspace(0, 0.25, int(48000 * 0.25), endpoint=False, dtype=np.float32)
        _write_pcm_wav(root / rel, 0.2 * np.sin(2 * np.pi * 440 * t))
        sounds.append(
            {
                "id": sid,
                "name": sid,
                "category": cat,
                "file": rel,
                "tags": [cat],
                "duration": 0.25,
                "channels": 1,
                "sync": {"at": sync_at, "meets": "instant", "how": "test"},
                "timing": {"audible_start": 0.0, "onset": 0.01, "peak": sync_at, "body_end": 0.15, "audible_end": 0.22},
                "level": {"lufs": lufs, "true_peak_dbtp": -6.0, "tier": "medium"},
                "under_voiceover_db": duck,
            }
        )
    (root / "sounds.json").write_text(json.dumps({"sounds": sounds}), encoding="utf-8")
    return root


def test_audio_config_defaults_and_validation(tmp_path: Path) -> None:
    cfg = load_config(config_path=None)
    assert cfg.audio.sfx_enabled is True
    assert cfg.audio.sfx_relative_db == -10.0
    assert cfg.audio.sfx_density == "medium"
    assert cfg.audio.bgm_enabled is False

    bad = tmp_path / "bad.toml"
    bad.write_text("[audio]\nsfx_relative_db = 2.0\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="sfx_relative_db"):
        load_config(config_path=bad)

    bad2 = tmp_path / "bad2.toml"
    bad2.write_text("[audio]\nsfx_density = 'chaos'\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="sfx_density"):
        load_config(config_path=bad2)


def test_load_sfx_catalogue_missing_dir_raises(tmp_path: Path) -> None:
    with pytest.raises(ToolMissingError, match="sfx-kit"):
        load_sfx_catalogue(tmp_path / "missing_sfx")


def test_plan_sound_cues_sync_point_relative_gain_and_no_repeat(tmp_path: Path) -> None:
    kit = _build_fake_sfx_kit(tmp_path / "sfx")
    catalogue = load_sfx_catalogue(kit)
    assert len(catalogue) == 9

    events = [
        SoundEvent(kind="transition", time=0.05),   # before sync_at=0.096 -> clamps start_time=0.0, trim_start>0
        SoundEvent(kind="element_appear", time=1.0),
        SoundEvent(kind="element_appear", time=1.1), # throttled at medium density (< 0.45s)
        SoundEvent(kind="element_appear", time=1.7),
        SoundEvent(kind="transition", time=3.0),
        SoundEvent(kind="number_count", time=4.2),
    ]
    cues = plan_sound_cues(events, catalogue, voice_lufs=-16.0, sfx_relative_db=-10.0, density="medium")

    # 1st transition at t=0.05 with sync_at=0.096 -> start_time=0.0, trim_start=0.046
    assert cues[0].start_time == 0.0
    assert abs(cues[0].trim_start - (cues[0].entry.sync_at - 0.05)) < 1e-4

    # 2nd element_appear at 1.1s was throttled -> 5 cues total
    assert len(cues) == 5

    # Exact relative loudness: target is -16 + (-10) = -26 LUFS -> gain_db = -26 - entry.lufs
    for cue in cues:
        expected_gain = (-16.0 + -10.0) - cue.entry.lufs
        assert abs(cue.gain_db - expected_gain) < 1e-4

    # Never repeat the same sound twice in a row
    for a, b in zip(cues, cues[1:]):
        assert a.entry.id != b.entry.id


def test_measure_and_mix_video_audio_preserves_voice_clarity(tmp_path: Path) -> None:
    kit = _build_fake_sfx_kit(tmp_path / "sfx")
    catalogue = load_sfx_catalogue(kit)

    t = np.linspace(0, 2.0, 24000 * 2, endpoint=False, dtype=np.float32)
    voice_samples = 0.25 * np.sin(2 * np.pi * 220 * t)
    voice_wav = tmp_path / "voice.wav"
    _write_pcm_wav(voice_wav, voice_samples, sample_rate=24000, channels=1)

    lufs = measure_audio_lufs(voice_wav)
    assert -30.0 < lufs < -5.0

    cues = plan_sound_cues(
        [SoundEvent("transition", 0.5), SoundEvent("element_appear", 1.2)],
        catalogue,
        voice_lufs=lufs,
        sfx_relative_db=-10.0,
    )
    out_wav = tmp_path / "mixed.wav"
    words = [WordTiming("Hello", 0.2, 0.8), WordTiming("world", 1.0, 1.7)]
    res_path = mix_video_audio(voice_wav, cues, words, out_wav)
    assert res_path.is_file()
    with wave.open(str(res_path), "rb") as wf:
        assert wf.getframerate() == 48000
        assert wf.getnchannels() == 2
        assert wf.getnframes() == 48000 * 2
