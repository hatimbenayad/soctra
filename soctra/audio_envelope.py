"""Pre-computed per-frame audio energy envelopes and word-anchor timing resolution."""

from __future__ import annotations

import math
import re
import wave
from pathlib import Path
from typing import Any, Sequence

import numpy as np

from soctra.models import WordTiming
from soctra.sfx import MIX_SAMPLE_RATE, _read_audio_stereo_48k

_NORM_RE = re.compile(r"[^\w]+", re.UNICODE)


def _read_wav_mono_fast(path: Path) -> tuple[np.ndarray, int] | None:
    """Fast stdlib PCM WAV reader (avoids spawning ffmpeg for local .wav voiceovers)."""
    if path.suffix.lower() != ".wav":
        return None
    try:
        with wave.open(str(path), "rb") as wf:
            sr = wf.getframerate()
            ch = max(1, wf.getnchannels())
            sw = wf.getsampwidth()
            raw = wf.readframes(wf.getnframes())
    except (OSError, EOFError, wave.Error):
        return None

    if sw == 2:
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        signed = b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16)
        signed = np.where(signed & 0x800000, signed - 0x1000000, signed)
        arr = signed.astype(np.float32) / 8388608.0
    else:
        return None

    if arr.size == 0 or sr <= 0:
        return None
    if ch > 1:
        arr = arr.reshape(-1, ch).mean(axis=1)
    return arr, sr


def _norm_token(text: str | None) -> str:
    if not text:
        return ""
    # Strip Arabic tatweel & harakat so unvocalized/vocalized anchors match cleanly.
    cleaned = re.sub(r"[\u0640\u064B-\u065F\u0670]", "", str(text))
    return _NORM_RE.sub("", cleaned).casefold()


def compute_audio_envelope(
    audio_path: Path | str,
    *,
    fps: int = 30,
    total_duration: float | None = None,
    attack: float = 0.65,
    release: float = 0.28,
) -> list[float]:
    """Compute a normalized per-frame [0.0..1.0] vocal RMS energy envelope.

    Deterministic and zero-overhead inside Remotion: instead of decoding audio FFTs on every
    browser frame, Python extracts one smoothed scalar per rendered frame and passes it in
    ``props.audioEnvelope``. Returns an empty list if decoding fails or audio is empty.
    """
    path = Path(audio_path)
    if not path.is_file() or fps <= 0:
        return []

    fast = _read_wav_mono_fast(path)
    if fast is not None:
        mono, sr = fast
    else:
        try:
            stereo = _read_audio_stereo_48k(path)
        except Exception:
            return []
        if stereo.size == 0:
            return []
        mono = stereo.mean(axis=1).astype(np.float32)
        sr = MIX_SAMPLE_RATE

    if mono.size == 0:
        return []
    samples_per_frame = max(1, int(round(sr / float(fps))))
    if total_duration is not None and total_duration > 0:
        n_frames = max(1, int(math.ceil(total_duration * fps)))
    else:
        n_frames = max(1, int(math.ceil(mono.size / float(samples_per_frame))))

    raw_rms = np.zeros(n_frames, dtype=np.float32)
    for i in range(n_frames):
        s0 = i * samples_per_frame
        if s0 >= mono.size:
            break
        s1 = min(mono.size, s0 + samples_per_frame)
        chunk = mono[s0:s1]
        if chunk.size > 0:
            raw_rms[i] = float(np.sqrt(np.mean(chunk * chunk)))

    peak_ref = float(np.percentile(raw_rms[raw_rms > 1e-5], 95)) if np.any(raw_rms > 1e-5) else 0.0
    if peak_ref <= 1e-6:
        return [0.0] * n_frames

    # Soft-compress dynamic range slightly so conversational speech drives lively motion
    # without pinning at 1.0 on plosives or staying flat on quieter syllables.
    norm = np.clip(raw_rms / peak_ref, 0.0, 1.0) ** 0.85

    env = np.zeros(n_frames, dtype=np.float32)
    prev = 0.0
    atk = max(0.05, min(1.0, float(attack)))
    rel = max(0.05, min(1.0, float(release)))
    for i, val in enumerate(norm.tolist()):
        coeff = atk if val > prev else rel
        prev = prev + (val - prev) * coeff
        env[i] = prev

    return [round(float(v), 3) for v in env.tolist()]


def find_word_timestamp(
    words: Sequence[WordTiming],
    target_word: str | None,
    *,
    window_start: float | None = None,
    window_end: float | None = None,
) -> float | None:
    """Find the start timestamp of ``target_word`` inside an optional time window (Unicode-safe)."""
    target = _norm_token(target_word)
    if not target:
        return None

    in_window: list[WordTiming] = []
    for w in words:
        if window_start is not None and w.end < window_start - 0.05:
            continue
        if window_end is not None and w.start > window_end + 0.05:
            continue
        in_window.append(w)

    candidates = in_window if in_window else list(words)
    # Prefer exact normalized match before substring match.
    for w in candidates:
        if _norm_token(w.word) == target:
            return round(float(w.start), 3)
    for w in candidates:
        tok = _norm_token(w.word)
        if tok and (target in tok or tok in target):
            return round(float(w.start), 3)
    return None


def _resolve_item_timing(
    item: dict[str, Any],
    words: Sequence[WordTiming],
    scene_start: float,
    scene_end: float,
    *,
    relative_key: str = "delaySec",
    absolute_key: str | None = "atSec",
) -> dict[str, Any]:
    """Resolve ``atWord`` / ``at_word`` on a dict item into scene-relative seconds."""
    out = dict(item)
    word = out.get("atWord") or out.get("at_word")
    if word is None:
        return out

    matched = find_word_timestamp(
        words,
        str(word),
        window_start=scene_start,
        window_end=scene_end,
    )
    if matched is None:
        return out

    rel = round(max(0.0, matched - scene_start), 3)
    if absolute_key is not None and out.get(absolute_key) is None:
        out[absolute_key] = rel
    if out.get(relative_key) is None:
        out[relative_key] = rel
    return out


def resolve_scene_payload_anchors(
    payload: dict[str, Any],
    words: Sequence[WordTiming],
    *,
    scene_start: float,
    scene_end: float,
) -> dict[str, Any]:
    """Resolve ``triggerWord``/``revealWord`` and nested ``atWord`` anchors in a serialized SceneSpec."""
    out = dict(payload)
    trigger = out.get("triggerWord") or out.get("revealWord")
    if out.get("revealTime") is None and trigger:
        matched = find_word_timestamp(
            words,
            str(trigger),
            window_start=scene_start,
            window_end=scene_end,
        )
        if matched is not None:
            out["revealTime"] = matched

    if isinstance(out.get("callouts"), list):
        out["callouts"] = [
            _resolve_item_timing(c, words, scene_start, scene_end, relative_key="delaySec", absolute_key="atSec")
            if isinstance(c, dict)
            else c
            for c in out["callouts"]
        ]
    if isinstance(out.get("insertLines"), list):
        out["insertLines"] = [
            _resolve_item_timing(ins, words, scene_start, scene_end, relative_key="delaySec", absolute_key=None)
            if isinstance(ins, dict)
            else ins
            for ins in out["insertLines"]
        ]
    if isinstance(out.get("codeAnnotations"), list):
        out["codeAnnotations"] = [
            _resolve_item_timing(ann, words, scene_start, scene_end, relative_key="delaySec", absolute_key=None)
            if isinstance(ann, dict)
            else ann
            for ann in out["codeAnnotations"]
        ]
    if isinstance(out.get("motionTracks"), list):
        out["motionTracks"] = [
            _resolve_item_timing(tr, words, scene_start, scene_end, relative_key="atSec", absolute_key="atSec")
            if isinstance(tr, dict)
            else tr
            for tr in out["motionTracks"]
        ]
    return out
