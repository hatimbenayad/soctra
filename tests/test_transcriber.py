from pathlib import Path
from types import SimpleNamespace
import pytest

from soctra.models import NoSpeechError, SoctraError
from soctra.transcriber import clear_model_cache, transcribe_audio


class FakeWhisperModel:
    init_calls: list[tuple[str, str, str]] = []
    transcribe_calls: list[dict] = []
    next_segments: list[SimpleNamespace] = []
    next_language: str = "en"

    def __init__(self, model_size: str, device: str = "cpu", compute_type: str = "int8") -> None:
        self.__class__.init_calls.append((model_size, device, compute_type))

    def transcribe(self, audio_path: str, **kwargs):
        self.__class__.transcribe_calls.append({"audio_path": audio_path, **kwargs})
        info = SimpleNamespace(language=kwargs.get("language") or self.__class__.next_language)
        return iter(self.__class__.next_segments), info


def test_transcribe_audio_uses_vad_and_caches_model(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    clear_model_cache()
    FakeWhisperModel.init_calls.clear()
    FakeWhisperModel.transcribe_calls.clear()
    FakeWhisperModel.next_segments = [
        SimpleNamespace(start=0.0, end=1.2, text="  Hello there "),
        SimpleNamespace(start=1.2, end=2.8, text=" General Kenobi "),
    ]
    FakeWhisperModel.next_language = "en"

    monkeypatch.setattr("soctra.transcriber._load_whisper_model_cls", lambda: FakeWhisperModel)

    wav = tmp_path / "audio.wav"
    wav.write_bytes(b"RIFF")

    segs, lang = transcribe_audio(wav, model_size="small", device="cpu", compute_type="int8")
    assert lang == "en"
    assert len(segs) == 2
    assert segs[0].text == "Hello there"
    assert FakeWhisperModel.transcribe_calls[0]["vad_filter"] is True
    assert FakeWhisperModel.transcribe_calls[0]["language"] is None

    # Second call with same model config reuses cached model instance
    transcribe_audio(wav, model_size="small", device="cpu", compute_type="int8", language="fr")
    assert len(FakeWhisperModel.init_calls) == 1
    assert FakeWhisperModel.transcribe_calls[1]["language"] == "fr"


def test_transcribe_audio_raises_no_speech_on_empty_segments(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    clear_model_cache()
    FakeWhisperModel.next_segments = [SimpleNamespace(start=0.0, end=1.0, text="   ")]
    monkeypatch.setattr("soctra.transcriber._load_whisper_model_cls", lambda: FakeWhisperModel)

    wav = tmp_path / "music.wav"
    wav.write_bytes(b"RIFF")

    with pytest.raises(NoSpeechError, match="No speech detected"):
        transcribe_audio(wav)


def test_transcribe_audio_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(SoctraError, match="not found"):
        transcribe_audio(tmp_path / "missing.wav")
