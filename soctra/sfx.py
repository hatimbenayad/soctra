from __future__ import annotations

import json
import math
import shutil
import subprocess
import wave
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import numpy as np

from soctra.models import AudioConfig, SoctraError, ToolMissingError, WordTiming

MIX_SAMPLE_RATE = 48000

_EVENT_VARIANT_POOLS: dict[str, tuple[str, ...]] = {
    "transition": (
        "whoosh-fast-medium",
        "whoosh-fast-soft",
        "swish-medium",
        "zip-in-medium",
        "whoosh-medium-soft",
    ),
    "element_appear": (
        "pop-small-in",
        "pop-medium-in",
        "click-tap-soft",
        "pop-small-bubble",
        "impact-light-soft",
    ),
    "number_count": (
        "data-countup-short",
        "data-number-land",
        "tone-ding-mid",
        "tone-ding-high",
        "data-tick",
    ),
    "warning": (
        "notification-alert-soft",
        "notification-error-soft",
        "notification-attention-soft",
    ),
    "reveal": (
        "shimmer-short-soft",
        "shimmer-short-sparkle",
        "impact-light-firm",
        "notification-success-soft",
    ),
    "keyword_pop": (
        "click-hover-soft",
        "click-tap-soft",
        "tone-ding-mid",
        "pop-small-in",
    ),
    "keystroke": (
        "keyboard-letter-soft",
        "keyboard-letter-medium",
        "keyboard-typing-steady-short",
    ),
    "end_sting": (
        "sting-minimal-short",
        "sting-airy-short",
        "shimmer-short-bright",
    ),
    "loop_open": (
        "riser-1s-soft",
        "writing-pencil-tick",
        "data-tick",
        "click-button-soft",
    ),
    "loop_reveal": (
        "pop-medium-in",
        "impact-light-soft",
        "pop-large-in",
        "impact-light-firm",
    ),
}

_APPLE_EVENT_VARIANT_POOLS: dict[str, tuple[str, ...]] = {
    "transition": (
        "whoosh-fast-soft",
        "whoosh-medium-soft",
        "swish-medium",
    ),
    "element_appear": (
        "click-tap-soft",
        "click-hover-soft",
        "shimmer-short-soft",
    ),
    "number_count": (
        "data-tick",
        "click-tap-soft",
        "tone-ding-mid",
    ),
    "warning": (
        "notification-attention-soft",
        "click-tap-soft",
    ),
    "reveal": (
        "shimmer-short-soft",
        "whoosh-fast-soft",
        "impact-light-soft",
    ),
    "keyword_pop": (
        "click-hover-soft",
        "click-tap-soft",
    ),
    "keystroke": (
        "keyboard-letter-soft",
        "click-tap-soft",
    ),
    "end_sting": (
        "sting-minimal-short",
        "sting-airy-short",
    ),
    "loop_open": (
        "riser-1s-soft",
        "data-tick",
    ),
    "loop_reveal": (
        "shimmer-short-soft",
        "impact-light-soft",
    ),
}

_DESK_EVENT_VARIANT_POOLS: dict[str, tuple[str, ...]] = {
    "transition": (
        "swish-medium",
        "whoosh-fast-soft",
        "whoosh-medium-soft",
    ),
    "element_appear": (
        "writing-pen-tick",
        "writing-marker-tick",
        "click-tap-soft",
    ),
    "number_count": (
        "tone-ding-high",
        "data-tick",
        "writing-pen-tick",
    ),
    "warning": (
        "writing-marker-draw",
        "notification-attention-soft",
    ),
    "reveal": (
        "writing-marker-draw",
        "writing-pen-draw",
        "writing-highlighter",
    ),
    "keyword_pop": (
        "writing-pen-tick",
        "click-tap-soft",
    ),
    "keystroke": (
        "keyboard-letter-soft",
        "keyboard-return-medium",
        "keyboard-typing-quick-short",
    ),
    "end_sting": (
        "notification-success-soft",
        "tone-ding-high",
        "sting-minimal-short",
    ),
    "loop_open": (
        "writing-pen-tick",
        "riser-1s-soft",
    ),
    "loop_reveal": (
        "writing-marker-draw",
        "tone-ding-high",
    ),
}

_CREATOR_EVENT_VARIANT_POOLS: dict[str, tuple[str, ...]] = {
    "transition": (
        "whoosh-fast-medium",
        "whoosh-fast-soft",
        "swish-medium",
        "zip-in-medium",
    ),
    "element_appear": (
        "pop-small-in",
        "pop-medium-in",
        "click-tap-soft",
        "writing-pen-tick",
    ),
    "number_count": (
        "data-countup-short",
        "data-number-land",
        "tone-ding-mid",
    ),
    "warning": (
        "notification-alert-soft",
        "notification-error-soft",
    ),
    "reveal": (
        "whoosh-fast-medium",
        "impact-light-soft",
        "pop-medium-in",
        "shimmer-short-soft",
    ),
    "keyword_pop": (
        "click-tap-soft",
        "pop-small-in",
        "tone-ding-mid",
    ),
    "keystroke": (
        "keyboard-letter-soft",
        "keyboard-letter-medium",
        "keyboard-typing-steady-short",
        "keyboard-typing-quick-short",
    ),
    "stamp_impact": (
        "impact-light-firm",
        "impact-light-soft",
        "pop-large-in",
    ),
    "sketch_draw": (
        "writing-marker-draw",
        "writing-pen-draw",
        "writing-pen-tick",
    ),
    "end_sting": (
        "sting-minimal-short",
        "sting-airy-short",
        "shimmer-short-bright",
    ),
    "loop_open": (
        "riser-1s-soft",
        "writing-pen-tick",
    ),
    "loop_reveal": (
        "pop-medium-in",
        "impact-light-firm",
        "pop-large-in",
    ),
}

_MICRO_EVENTS = frozenset({"element_appear", "keyword_pop", "keystroke"})
_DENSITY_MIN_GAP_SEC = {"low": 0.90, "medium": 0.45, "high": 0.20}


@dataclass(frozen=True)
class SoundEntry:
    """Single sound effect record loaded from Wyzowl SFX Kit sounds.json."""

    id: str
    path: Path
    category: str
    tags: tuple[str, ...]
    duration: float
    lufs: float
    sync_at: float
    under_voiceover_db: float


@dataclass(frozen=True)
class SoundEvent:
    """Visual beat emitted by the motion timeline."""

    kind: str
    time: float


@dataclass(frozen=True)
class SoundCue:
    """Placed sound effect ready to mix into the final audio track."""

    entry: SoundEntry
    kind: str
    event_time: float
    start_time: float
    trim_start: float
    gain_db: float


def load_sfx_catalogue(sfx_dir: Path) -> list[SoundEntry]:
    """Load the Wyzowl SFX Kit catalogue from <sfx_dir>/sounds.json."""
    root = Path(sfx_dir)
    manifest = root / "sounds.json"
    if not manifest.is_file():
        raise ToolMissingError(
            f"Wyzowl SFX Kit not found at '{root}'. "
            "Install it with: git clone https://github.com/wyzowl/sfx-kit.git assets/sfx"
        )

    try:
        raw = json.loads(manifest.read_text(encoding="utf-8"))
        items = raw["sounds"]
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise SoctraError(f"Could not read SFX catalogue '{manifest}': {exc}") from exc

    entries: list[SoundEntry] = []
    for item in items:
        wav_path = root / str(item["file"])
        if not wav_path.is_file():
            continue
        entries.append(
            SoundEntry(
                id=str(item["id"]),
                path=wav_path,
                category=str(item.get("category", "")),
                tags=tuple(str(t) for t in item.get("tags", [])),
                duration=float(item["duration"]),
                lufs=float(item["level"]["lufs"]),
                sync_at=float(item["sync"]["at"]),
                under_voiceover_db=float(item.get("under_voiceover_db", -3.0)),
            )
        )
    if not entries:
        raise ToolMissingError(f"No WAV sound files found under '{root}'.")
    return entries


def _read_audio_stereo_48k(path: Path) -> np.ndarray:
    """Decode any WAV (including 24-bit) to 48 kHz stereo float32."""
    ffmpeg_cmd = shutil.which("ffmpeg")
    if ffmpeg_cmd is not None:
        proc = subprocess.run(
            [
                ffmpeg_cmd,
                "-v",
                "error",
                "-i",
                str(path),
                "-f",
                "f32le",
                "-acodec",
                "pcm_f32le",
                "-ar",
                str(MIX_SAMPLE_RATE),
                "-ac",
                "2",
                "pipe:1",
            ],
            capture_output=True,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout:
            return np.frombuffer(proc.stdout, dtype=np.float32).reshape(-1, 2).copy()

    # Pure-Python fallback for 16-bit/24-bit PCM WAV files in unit tests / offline setups
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())

    if sw == 2:
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        signed = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int32) << 16))
        signed = np.where(signed & 0x800000, signed - 0x1000000, signed)
        arr = signed.astype(np.float32) / 8388608.0
    else:
        raise SoctraError(f"Unsupported WAV sample width {sw} in '{path}'.")

    arr = arr.reshape(-1, ch)
    if ch == 1:
        arr = np.repeat(arr, 2, axis=1)
    elif ch > 2:
        arr = arr[:, :2]

    if sr != MIX_SAMPLE_RATE and arr.shape[0] > 0:
        new_len = max(1, int(round(arr.shape[0] * MIX_SAMPLE_RATE / sr)))
        x_old = np.linspace(0.0, 1.0, num=arr.shape[0], endpoint=False)
        x_new = np.linspace(0.0, 1.0, num=new_len, endpoint=False)
        left = np.interp(x_new, x_old, arr[:, 0])
        right = np.interp(x_new, x_old, arr[:, 1])
        arr = np.stack([left, right], axis=1).astype(np.float32)
    return arr


def measure_audio_lufs(audio_path: Path) -> float:
    """Measure active voice loudness in approximate LUFS for relative SFX mixing."""
    stereo = _read_audio_stereo_48k(Path(audio_path))
    if stereo.size == 0:
        return -18.0
    mono = stereo.mean(axis=1)
    frame_size = int(MIX_SAMPLE_RATE * 0.05)
    usable = (mono.size // frame_size) * frame_size
    if usable == 0:
        rms = float(np.sqrt(np.mean(mono**2)) + 1e-9)
        return max(-45.0, min(-3.0, 20.0 * math.log10(rms)))

    frames = mono[:usable].reshape(-1, frame_size)
    frame_rms = np.sqrt(np.mean(frames**2, axis=1))
    active = frame_rms[frame_rms > 10 ** (-45.0 / 20.0)]
    if active.size == 0:
        return -20.0
    rms = float(np.sqrt(np.mean(active**2)) + 1e-9)
    return max(-45.0, min(-3.0, 20.0 * math.log10(rms)))


def plan_sound_cues(
    events: Iterable[SoundEvent],
    catalogue: list[SoundEntry],
    voice_lufs: float,
    sfx_relative_db: float = -10.0,
    density: str = "medium",
    profile: str = "default",
) -> list[SoundCue]:
    """Select, rotate, throttle, and sync-align SFX cues relative to voice loudness."""
    by_id = {entry.id: entry for entry in catalogue}
    min_micro_gap = _DENSITY_MIN_GAP_SEC.get(density, 0.45)
    if profile == "apple":
        min_micro_gap = max(min_micro_gap, 0.85)
    if profile == "apple":
        pools = _APPLE_EVENT_VARIANT_POOLS
    elif profile == "desk":
        pools = _DESK_EVENT_VARIANT_POOLS
    elif profile == "creator":
        pools = _CREATOR_EVENT_VARIANT_POOLS
    else:
        pools = _EVENT_VARIANT_POOLS

    sorted_events = sorted(events, key=lambda e: e.time)
    cues: list[SoundCue] = []
    last_id: str | None = None
    last_micro_time = -999.0
    pool_cursors: dict[str, int] = {}

    for ev in sorted_events:
        if ev.kind in _MICRO_EVENTS and (ev.time - last_micro_time) < min_micro_gap:
            continue

        pool_ids = pools.get(ev.kind, pools["element_appear"])
        candidates = [by_id[sid] for sid in pool_ids if sid in by_id]
        if not candidates:
            candidates = catalogue

        start_cursor = pool_cursors.get(ev.kind, 0)
        chosen: SoundEntry | None = None
        for offset in range(len(candidates)):
            cand = candidates[(start_cursor + offset) % len(candidates)]
            if cand.id != last_id or len(candidates) == 1:
                chosen = cand
                pool_cursors[ev.kind] = (start_cursor + offset + 1) % len(candidates)
                break
        if chosen is None:
            chosen = candidates[0]

        raw_start = ev.time - chosen.sync_at
        if raw_start < 0.0:
            trim_start = -raw_start
            start_time = 0.0
            if trim_start >= chosen.duration - 0.03:
                continue
        else:
            trim_start = 0.0
            start_time = raw_start

        # Target SFX loudness = voice_lufs + sfx_relative_db (e.g. -10 dB under voice)
        target_lufs = voice_lufs + sfx_relative_db
        gain_db = max(-18.0, min(6.0, target_lufs - chosen.lufs))

        cues.append(
            SoundCue(
                entry=chosen,
                kind=ev.kind,
                event_time=ev.time,
                start_time=start_time,
                trim_start=trim_start,
                gain_db=gain_db,
            )
        )
        last_id = chosen.id
        if ev.kind in _MICRO_EVENTS:
            last_micro_time = ev.time

    return cues


def _build_speech_duck_mask(total_samples: int, words: list[WordTiming], duck_db: float) -> np.ndarray:
    """Create per-sample multiplier that ducks SFX/BGM smoothly during active words."""
    mask = np.ones(total_samples, dtype=np.float32)
    if not words or duck_db >= 0.0:
        return mask

    duck_gain = float(10 ** (duck_db / 20.0))
    ramp = int(MIX_SAMPLE_RATE * 0.04)  # 40ms smooth ramp
    for w in words:
        s = max(0, int(round(w.start * MIX_SAMPLE_RATE)) - ramp)
        e = min(total_samples, int(round(w.end * MIX_SAMPLE_RATE)) + ramp)
        if e > s:
            mask[s:e] = np.minimum(mask[s:e], duck_gain)
    return mask


def mix_video_audio(
    voice_wav: Path,
    cues: list[SoundCue],
    words: list[WordTiming],
    output_wav: Path,
    bgm_path: Path | None = None,
    audio_cfg: AudioConfig | None = None,
) -> Path:
    """Mix Kokoro voiceover with sync-aligned, speech-ducked SFX (and optional BGM)."""
    cfg = audio_cfg or AudioConfig()
    voice_arr = _read_audio_stereo_48k(Path(voice_wav))
    total_samples = voice_arr.shape[0]
    if total_samples == 0:
        raise SoctraError("Voiceover audio is empty; cannot mix SFX.")

    sfx_bus = np.zeros_like(voice_arr, dtype=np.float64)
    decoded_cache: dict[Path, np.ndarray] = {}

    for cue in cues:
        if cue.entry.path not in decoded_cache:
            decoded_cache[cue.entry.path] = _read_audio_stereo_48k(cue.entry.path)
        clip = decoded_cache[cue.entry.path]
        trim_idx = int(round(cue.trim_start * MIX_SAMPLE_RATE))
        if trim_idx >= clip.shape[0]:
            continue
        clip = clip[trim_idx:].copy()
        if trim_idx > 0:
            fade_len = min(int(MIX_SAMPLE_RATE * 0.02), clip.shape[0])
            if fade_len > 0:
                clip[:fade_len] *= np.linspace(0.0, 1.0, fade_len, dtype=np.float32)[:, None]

        start_idx = int(round(cue.start_time * MIX_SAMPLE_RATE))
        if start_idx >= total_samples:
            continue
        usable = min(clip.shape[0], total_samples - start_idx)
        if usable <= 0:
            continue

        gain_lin = float(10 ** (cue.gain_db / 20.0))
        duck_mask = _build_speech_duck_mask(
            total_samples,
            words,
            duck_db=min(cue.entry.under_voiceover_db, cfg.sfx_duck_db),
        )
        segment_duck = duck_mask[start_idx : start_idx + usable, None]
        sfx_bus[start_idx : start_idx + usable] += clip[:usable] * gain_lin * segment_duck

    mix = voice_arr.astype(np.float64) + sfx_bus

    if bgm_path is not None and Path(bgm_path).is_file():
        bgm_arr = _read_audio_stereo_48k(Path(bgm_path))
        if bgm_arr.shape[0] > 0:
            reps = (total_samples // bgm_arr.shape[0]) + 1
            looped = np.tile(bgm_arr, (reps, 1))[:total_samples]
            bgm_lufs = measure_audio_lufs(Path(bgm_path))
            voice_lufs = measure_audio_lufs(Path(voice_wav))
            bgm_gain = 10 ** (((voice_lufs + cfg.bgm_relative_db) - bgm_lufs) / 20.0)
            bgm_duck = _build_speech_duck_mask(total_samples, words, duck_db=cfg.bgm_duck_db)[:, None]
            mix += looped * bgm_gain * bgm_duck

    # True-peak ceiling guard (-1.0 dBTP)
    peak = float(np.max(np.abs(mix)))
    ceiling = 0.89
    if peak > ceiling:
        mix *= ceiling / peak

    out = Path(output_wav)
    out.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = (np.clip(mix, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(out), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(MIX_SAMPLE_RATE)
        wf.writeframes(pcm16.tobytes())
    return out
