from pathlib import Path
import pytest

from soctra.config import load_config
from soctra.models import (
    ConfigError,
    Segment,
    SoctraConfig,
    TranscriptResult,
    VideoRef,
)


def test_default_config_when_no_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.chdir(tmp_path)
    cfg = load_config()
    assert cfg.model_size == "small"
    assert cfg.device == "cpu"
    assert cfg.compute_type == "int8"
    assert cfg.language is None
    assert cfg.vad_filter is True
    assert cfg.cookies_file is None
    assert cfg.keep_audio is False
    assert cfg.check_ytdlp_updates is True


def test_load_config_from_toml(tmp_path: Path) -> None:
    cookies = tmp_path / "cookies.txt"
    cookies.write_text("# Netscape HTTP Cookie File\n", encoding="utf-8")
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text(
        f'''
model_size = "base"
language = "fr"
vad_filter = false
cookies_file = "{cookies.as_posix()}"
keep_audio = true
cache_dir = "my_cache"
output_dir = "my_out"
''',
        encoding="utf-8",
    )

    cfg = load_config(config_path=toml_path)
    assert cfg.model_size == "base"
    assert cfg.language == "fr"
    assert cfg.vad_filter is False
    assert cfg.cookies_file == cookies
    assert cfg.keep_audio is True
    assert cfg.cache_dir == Path("my_cache")
    assert cfg.output_dir == Path("my_out")


def test_runtime_overrides_take_precedence(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text('model_size = "base"\nlanguage = "fr"\n', encoding="utf-8")

    cfg = load_config(config_path=toml_path, overrides={"model_size": "tiny", "language": "en"})
    assert cfg.model_size == "tiny"
    assert cfg.language == "en"


def test_invalid_toml_raises_config_error(tmp_path: Path) -> None:
    bad_toml = tmp_path / "soctra.toml"
    bad_toml.write_text("model_size = [unclosed\n", encoding="utf-8")
    with pytest.raises(ConfigError):
        load_config(config_path=bad_toml)


def test_invalid_model_size_raises_config_error(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text('model_size = "gigantic"\n', encoding="utf-8")
    with pytest.raises(ConfigError, match="model_size"):
        load_config(config_path=toml_path)


def test_missing_cookies_file_raises_config_error(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text('cookies_file = "nonexistent_cookies.txt"\n', encoding="utf-8")
    with pytest.raises(ConfigError, match="cookies"):
        load_config(config_path=toml_path)


def test_empty_language_raises_config_error(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text('language = ""\n', encoding="utf-8")
    with pytest.raises(ConfigError, match="language"):
        load_config(config_path=toml_path)


def test_models_roundtrip_dict() -> None:
    ref = VideoRef(platform="youtube", video_id="dQw4w9WgXcQ", url="https://youtu.be/dQw4w9WgXcQ")
    seg = Segment(start=0.0, end=2.5, text="Hello world")
    res = TranscriptResult(
        video=ref,
        language="en",
        source="captions",
        segments=[seg],
        text="Hello world",
        cached=False,
        output_files={"txt": Path("output/youtube_dQw4w9WgXcQ.txt")},
    )
    payload = res.to_dict()
    restored = TranscriptResult.from_dict(payload)
    assert restored.video == ref
    assert restored.segments == [seg]
    assert restored.language == "en"
    assert restored.source == "captions"
    assert restored.text == "Hello world"
