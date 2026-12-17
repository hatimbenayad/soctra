from __future__ import annotations

import wave
from pathlib import Path
from typing import Any

import numpy as np

from soctra.models import NoSpeechError, Segment, SoctraError, ToolMissingError

_MODEL_CACHE: dict[tuple[str, str, str], Any] = {}


def clear_model_cache() -> None:
    """Clear cached WhisperModel instances (useful for tests)."""
    _MODEL_CACHE.clear()


def _load_whisper_model_cls() -> Any:
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise ToolMissingError(
            "faster-whisper is not installed. Install with: pip install faster-whisper"
        ) from exc
    return WhisperModel


def _get_model(model_size: str, device: str, compute_type: str) -> Any:
    key = (model_size, device, compute_type)
    if key not in _MODEL_CACHE:
        model_cls = _load_whisper_model_cls()
        _MODEL_CACHE[key] = model_cls(model_size, device=device, compute_type=compute_type)
    return _MODEL_CACHE[key]


def _load_pcm16_wav(audio_path: Path) -> np.ndarray:
    """Read a 16-bit PCM WAV file into a float32 numpy array normalized to [-1, 1]."""
    try:
        with wave.open(str(audio_path), "rb") as wf:
            frames = wf.readframes(wf.getnframes())
        samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
        return samples
    except (wave.Error, OSError) as exc:
        raise SoctraError(f"Could not read prepared WAV audio '{audio_path}': {exc}") from exc


def transcribe_audio(
    audio_path: Path,
    model_size: str = "small",
    device: str = "cpu",
    compute_type: str = "int8",
    language: str | None = None,
    vad_filter: bool = True,
) -> tuple[list[Segment], str]:
    """Transcribe a 16 kHz mono WAV file locally with faster-whisper."""
    path = Path(audio_path)
    if not path.is_file():
        raise SoctraError(f"Prepared audio file not found: {audio_path}")

    audio_data = _load_pcm16_wav(path)
    model = _get_model(model_size, device, compute_type)
    raw_segments, info = model.transcribe(
        audio_data,
        language=language,
        vad_filter=vad_filter,
    )

    segments: list[Segment] = []
    for seg in raw_segments:
        text = str(seg.text).strip()
        if text:
            segments.append(Segment(start=float(seg.start), end=float(seg.end), text=text))

    if not segments:
        raise NoSpeechError("No speech detected in this video (it may be silent or music-only).")

    detected_lang = str(getattr(info, "language", None) or language or "unknown")
    return segments, detected_lang
