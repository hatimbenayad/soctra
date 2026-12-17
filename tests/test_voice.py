import json
import wave
from pathlib import Path
from types import SimpleNamespace
import numpy as np
import pytest

from soctra.config import load_config
from soctra.models import ConfigError, SoctraConfig, SoctraError, ToolMissingError, WordTiming
from soctra.voice import resolve_kokoro_lang, synthesize_voice


class FakeKPipeline:
    def __init__(self, lang_code: str = "a") -> None:
        self.lang_code = lang_code

    def __call__(self, text: str, voice: str = "af_heart", speed: float = 1.0):
        # 0.5s of audio per call at 24 kHz
        audio = np.ones(12000, dtype=np.float32) * 0.1
        yield SimpleNamespace(graphemes=text, phonemes="", audio=audio, tokens=None)


class FakeKPipelineWithTokens:
    def __init__(self, lang_code: str = "a") -> None:
        self.lang_code = lang_code

    def __call__(self, text: str, voice: str = "af_heart", speed: float = 1.0):
        audio = np.ones(24000, dtype=np.float32) * 0.1  # 1.0s
        tokens = [
            SimpleNamespace(text="Hello", start_ts=0.0, end_ts=0.4),
            SimpleNamespace(text="world", start_ts=0.45, end_ts=0.95),
        ]
        yield SimpleNamespace(graphemes=text, phonemes="", audio=audio, tokens=tokens)


def test_voice_config_in_toml_and_validation(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text('[voice]\nlang = "en-gb"\nname = "bf_emma"\nspeed = 1.15\n', encoding="utf-8")
    cfg = load_config(config_path=toml_path)
    assert cfg.voice.lang == "en-gb"
    assert cfg.voice.name == "bf_emma"
    assert cfg.voice.speed == 1.15

    bad_toml = tmp_path / "bad.toml"
    bad_toml.write_text("[voice]\nspeed = 3.5\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="speed"):
        load_config(config_path=bad_toml)


def test_resolve_kokoro_lang() -> None:
    assert resolve_kokoro_lang("en") == "a"
    assert resolve_kokoro_lang("en-us") == "a"
    assert resolve_kokoro_lang("en-gb") == "b"
    assert resolve_kokoro_lang("fr") == "f"
    with pytest.raises(ConfigError, match="Unsupported"):
        resolve_kokoro_lang("xx-unknown")


def test_synthesize_voice_with_whisper_word_fallback(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("soctra.voice._load_kpipeline_cls", lambda: FakeKPipeline)
    monkeypatch.setattr(
        "soctra.voice._extract_words_with_whisper",
        lambda audio_24k, cfg, **kwargs: [
            WordTiming("First", 0.0, 0.2),
            WordTiming("scene.", 0.25, 0.45),
            WordTiming("Second", 0.5, 0.7),
            WordTiming("scene.", 0.75, 0.95),
        ],
    )

    res = synthesize_voice(
        ["First scene.", "Second scene."],
        config=SoctraConfig(),
        output_dir=tmp_path,
        stem="demo",
    )

    assert res.audio_path.is_file()
    assert res.timing_json_path.is_file()
    assert res.sample_rate == 24000
    assert abs(res.total_duration - 1.0) < 0.01
    assert len(res.segments) == 2
    assert res.segments[0].start == 0.0
    assert res.segments[1].start == 0.5
    assert len(res.words) == 4
    assert len(res.segments[0].words) == 2
    assert len(res.segments[1].words) == 2

    with wave.open(str(res.audio_path), "rb") as wf:
        assert wf.getframerate() == 24000
        assert wf.getnchannels() == 1
        assert wf.getnframes() == 24000

    timing = json.loads(res.timing_json_path.read_text(encoding="utf-8"))
    assert len(timing["words"]) == 4
    assert timing["segments"][1]["text"] == "Second scene."


def test_synthesize_voice_uses_native_kokoro_tokens_when_available(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("soctra.voice._load_kpipeline_cls", lambda: FakeKPipelineWithTokens)

    def fail_if_called(*args, **kwargs):
        raise AssertionError("Whisper fallback should not run when Kokoro provides word tokens")

    monkeypatch.setattr("soctra.voice._extract_words_with_whisper", fail_if_called)

    res = synthesize_voice(["Hello world"], config=SoctraConfig(), output_dir=tmp_path, stem="native")
    assert len(res.words) == 2
    assert res.words[0] == WordTiming("Hello", 0.0, 0.4)
    assert res.words[1] == WordTiming("world", 0.45, 0.95)


def test_synthesize_voice_empty_raises(tmp_path: Path) -> None:
    with pytest.raises(SoctraError, match="empty"):
        synthesize_voice([], output_dir=tmp_path)


def test_missing_kokoro_raises_tool_missing(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def raise_missing():
        raise ToolMissingError("kokoro-onnx is not installed")

    monkeypatch.setattr("soctra.voice._load_kpipeline_cls", lambda: None)
    monkeypatch.setattr("soctra.voice._load_kokoro_onnx_cls", raise_missing)
    with pytest.raises(ToolMissingError, match="kokoro"):
        synthesize_voice(["Hello"], output_dir=tmp_path)
