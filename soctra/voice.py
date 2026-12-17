from __future__ import annotations

import json
import re
import wave
from pathlib import Path
from typing import Any

import numpy as np

from soctra.config import load_config
from soctra.models import (
    ConfigError,
    SoctraConfig,
    SoctraError,
    ToolMissingError,
    VoiceResult,
    VoiceSegment,
    WordTiming,
)
from soctra.transcriber import _get_model

KOKORO_SAMPLE_RATE = 24000

_LANG_ALIASES: dict[str, str] = {
    "a": "a",
    "en": "a",
    "en-us": "a",
    "b": "b",
    "en-gb": "b",
    "e": "e",
    "es": "e",
    "f": "f",
    "fr": "f",
    "h": "h",
    "hi": "h",
    "i": "i",
    "it": "i",
    "j": "j",
    "ja": "j",
    "p": "p",
    "pt": "p",
    "z": "z",
    "zh": "z",
}

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


def resolve_kokoro_lang(lang: str) -> str:
    """Map user-friendly language codes (e.g. 'en-us', 'fr') to Kokoro lang codes."""
    key = lang.strip().lower()
    if key not in _LANG_ALIASES:
        supported = ", ".join(sorted(_LANG_ALIASES.keys()))
        raise ConfigError(f"Unsupported [voice].lang '{lang}'. Supported values: {supported}.")
    return _LANG_ALIASES[key]


def _load_kpipeline_cls() -> Any:
    try:
        from kokoro import KPipeline
    except ImportError as exc:
        raise ToolMissingError(
            "kokoro is not installed. Install with: pip install kokoro soundfile"
        ) from exc
    return KPipeline


def _resample_24k_to_16k(audio_24k: np.ndarray) -> np.ndarray:
    if audio_24k.size == 0:
        return audio_24k
    target_len = max(1, int(round(audio_24k.size * 16000 / KOKORO_SAMPLE_RATE)))
    x_old = np.linspace(0.0, 1.0, num=audio_24k.size, endpoint=False)
    x_new = np.linspace(0.0, 1.0, num=target_len, endpoint=False)
    return np.interp(x_new, x_old, audio_24k).astype(np.float32)


def _extract_words_with_whisper(audio_24k: np.ndarray, cfg: SoctraConfig) -> list[WordTiming]:
    """Run local faster-whisper with word_timestamps=True on generated audio."""
    audio_16k = _resample_24k_to_16k(audio_24k)
    model = _get_model(cfg.model_size, cfg.device, cfg.compute_type)
    raw_segments, _ = model.transcribe(
        audio_16k,
        language=None,
        vad_filter=False,
        word_timestamps=True,
    )
    words: list[WordTiming] = []
    for seg in raw_segments:
        for w in getattr(seg, "words", None) or []:
            text = str(w.word).strip()
            if text:
                words.append(WordTiming(word=text, start=float(w.start), end=float(w.end)))
    return words


def _extract_native_tokens(tokens: Any, time_offset: float) -> list[WordTiming]:
    if not tokens:
        return []
    words: list[WordTiming] = []
    for tok in tokens:
        text = str(getattr(tok, "text", "")).strip()
        start_ts = getattr(tok, "start_ts", None)
        end_ts = getattr(tok, "end_ts", None)
        if text and start_ts is not None and end_ts is not None:
            words.append(
                WordTiming(
                    word=text,
                    start=time_offset + float(start_ts),
                    end=time_offset + float(end_ts),
                )
            )
    return words


def _write_wav_24k(path: Path, audio: np.ndarray) -> None:
    clipped = np.clip(audio, -1.0, 1.0)
    pcm16 = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(KOKORO_SAMPLE_RATE)
        wf.writeframes(pcm16.tobytes())


def synthesize_voice(
    script: str | list[str],
    config: SoctraConfig | None = None,
    output_dir: Path | None = None,
    stem: str = "voiceover",
) -> VoiceResult:
    """Synthesize a script or scene list locally with Kokoro-82M and return word + sentence timings."""
    cfg = config or load_config()
    if isinstance(script, str):
        scenes = [s.strip() for s in _SENTENCE_SPLIT_RE.split(script.strip()) if s.strip()]
    else:
        scenes = [str(s).strip() for s in script if str(s).strip()]

    if not scenes:
        raise SoctraError("Cannot generate voiceover from empty script.")

    lang_code = resolve_kokoro_lang(cfg.voice.lang)
    kpipeline_cls = _load_kpipeline_cls()
    pipeline = kpipeline_cls(lang_code=lang_code)

    out_dir = Path(output_dir) if output_dir is not None else Path(cfg.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    all_audio: list[np.ndarray] = []
    segments: list[VoiceSegment] = []
    all_native_words: list[WordTiming] = []
    missing_native_tokens = False
    cursor = 0.0

    for idx, scene_text in enumerate(scenes):
        scene_chunks: list[np.ndarray] = []
        scene_words: list[WordTiming] = []
        chunk_cursor = cursor

        for result in pipeline(scene_text, voice=cfg.voice.name, speed=cfg.voice.speed):
            chunk = np.asarray(result.audio, dtype=np.float32).reshape(-1)
            if chunk.size == 0:
                continue
            scene_chunks.append(chunk)
            chunk_dur = chunk.size / KOKORO_SAMPLE_RATE
            native = _extract_native_tokens(getattr(result, "tokens", None), chunk_cursor)
            if native:
                scene_words.extend(native)
            else:
                missing_native_tokens = True
            chunk_cursor += chunk_dur

        if not scene_chunks:
            raise SoctraError(f"Kokoro produced empty audio for scene {idx + 1}.")

        scene_audio = np.concatenate(scene_chunks)
        duration = scene_audio.size / KOKORO_SAMPLE_RATE
        start = cursor
        end = cursor + duration
        cursor = end

        all_audio.append(scene_audio)
        all_native_words.extend(scene_words)
        segments.append(
            VoiceSegment(
                index=idx,
                text=scene_text,
                start=start,
                end=end,
                duration=duration,
                words=scene_words,
            )
        )

    combined_audio = np.concatenate(all_audio)
    if combined_audio.size == 0:
        raise SoctraError("Kokoro produced empty audio.")

    if missing_native_tokens:
        words = _extract_words_with_whisper(combined_audio, cfg)
        last_idx = len(segments) - 1
        segments = [
            VoiceSegment(
                index=seg.index,
                text=seg.text,
                start=seg.start,
                end=seg.end,
                duration=seg.duration,
                words=[
                    w
                    for w in words
                    if (
                        seg.start <= ((w.start + w.end) / 2.0) < seg.end
                        if seg.index < last_idx
                        else seg.start <= ((w.start + w.end) / 2.0)
                    )
                ],
            )
            for seg in segments
        ]
    else:
        words = all_native_words

    wav_path = out_dir / f"{stem}.wav"
    timing_path = out_dir / f"{stem}.timing.json"
    _write_wav_24k(wav_path, combined_audio)

    timing_payload = {
        "audio_path": str(wav_path),
        "sample_rate": KOKORO_SAMPLE_RATE,
        "total_duration": round(cursor, 3),
        "language": lang_code,
        "voice": cfg.voice.name,
        "segments": [s.to_dict() for s in segments],
        "words": [w.to_dict() for w in words],
    }
    timing_path.write_text(json.dumps(timing_payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return VoiceResult(
        audio_path=wav_path,
        sample_rate=KOKORO_SAMPLE_RATE,
        total_duration=cursor,
        language=lang_code,
        voice=cfg.voice.name,
        segments=segments,
        words=words,
        timing_json_path=timing_path,
    )
