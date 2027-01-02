from __future__ import annotations

import json
import math
import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np

from soctra.models import SoctraError, ToolMissingError

SUPPORTED_AUDIO_EXTENSIONS = frozenset({".mp3", ".wav", ".m4a", ".aac", ".flac", ".mp4"})
SUPPORTED_BG_IMAGE_EXTENSIONS = frozenset({".png", ".jpg", ".jpeg", ".webp"})
SUPPORTED_BG_VIDEO_EXTENSIONS = frozenset({".mp4", ".webm", ".mov"})


def _safe_name(name: str) -> str:
    base = Path(name or "upload").name
    cleaned = "".join(ch if (ch.isalnum() or ch in " ._-()") else "_" for ch in base).strip(" .")
    return cleaned or "upload"


def _has_audio_stream(media_path: Path) -> bool:
    """Verify via ffprobe that an .mp4 container actually contains an audio stream."""
    ffprobe = shutil.which("ffprobe")
    if ffprobe is None:
        return True  # Defer to ffmpeg decoding later if ffprobe is unavailable.
    proc = subprocess.run(
        [
            ffprobe,
            "-v",
            "error",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=codec_type",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(media_path),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    return proc.returncode == 0 and "audio" in (proc.stdout or "").lower()


def validate_audio_file(path: Path) -> Path:
    p = Path(path)
    if not p.exists() or not p.is_file():
        raise SoctraError(f"Audio file not found: {p}")
    if p.stat().st_size <= 0:
        raise SoctraError("The uploaded audio file is empty.")
    ext = p.suffix.lower()
    if ext not in SUPPORTED_AUDIO_EXTENSIONS:
        allowed = ", ".join(sorted(SUPPORTED_AUDIO_EXTENSIONS))
        raise SoctraError(f"Unsupported audio format '{ext or '(none)'}'. Supported formats: {allowed}.")
    if ext == ".mp4" and not _has_audio_stream(p):
        raise SoctraError(f"MP4 file '{p.name}' does not contain an audio stream.")
    return p


def _probe_with_ffprobe(audio_path: Path) -> dict:
    ffprobe = shutil.which("ffprobe")
    if ffprobe is None:
        return {}
    cmd = [
        ffprobe,
        "-v",
        "error",
        "-show_entries",
        "format=duration,format_name,size,bit_rate:stream=codec_name,sample_rate,channels",
        "-of",
        "json",
        str(audio_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        return {}
    try:
        return json.loads(proc.stdout or "{}")
    except json.JSONDecodeError:
        return {}


def probe_audio_metadata(audio_path: Path) -> dict:
    """Return metadata dict (duration, sample_rate, channels, codec, format_name, size_bytes)."""
    p = validate_audio_file(audio_path)
    data = _probe_with_ffprobe(p)
    fmt = data.get("format") or {}
    streams = data.get("streams") or []
    audio_stream = next((s for s in streams if str(s.get("codec_type", "audio")) == "audio"), (streams[0] if streams else {}))

    duration = 0.0
    try:
        duration = float(fmt.get("duration") or 0.0)
    except (TypeError, ValueError):
        duration = 0.0

    sample_rate = None
    try:
        if audio_stream.get("sample_rate") is not None:
            sample_rate = int(float(audio_stream["sample_rate"]))
    except (TypeError, ValueError):
        sample_rate = None

    channels = None
    try:
        if audio_stream.get("channels") is not None:
            channels = int(audio_stream["channels"])
    except (TypeError, ValueError):
        channels = None

    codec = str(audio_stream.get("codec_name") or "") or None
    format_name = str(fmt.get("format_name") or "") or p.suffix.lower().lstrip(".")
    size_bytes = p.stat().st_size
    try:
        if fmt.get("size") is not None:
            size_bytes = int(fmt["size"])
    except (TypeError, ValueError):
        size_bytes = p.stat().st_size

    # WAV fallback when ffprobe missing
    if (duration <= 0.0 or sample_rate is None) and p.suffix.lower() == ".wav":
        try:
            with wave.open(str(p), "rb") as wf:
                frames = wf.getnframes()
                sr = wf.getframerate() or 0
                ch = wf.getnchannels() or 1
                if sr > 0:
                    duration = frames / float(sr)
                    sample_rate = sr
                    channels = ch
                    codec = codec or "pcm_s16le"
                    format_name = format_name or "wav"
        except wave.Error as exc:
            raise SoctraError(f"Could not read WAV audio: {exc}") from exc

    if duration <= 0.0:
        # If ffprobe existed but couldn't parse, this is likely corrupt/unsupported.
        if shutil.which("ffprobe") is None:
            raise SoctraError(
                "Could not determine audio duration. Install ffmpeg/ffprobe for non-WAV formats or use a valid WAV file."
            )
        raise SoctraError("The audio file appears to be corrupted or has zero duration.")

    return {
        "duration": float(duration),
        "sample_rate": sample_rate,
        "channels": channels,
        "codec": codec,
        "format_name": format_name,
        "size_bytes": int(size_bytes),
    }


def prepare_stt_wav(audio_path: Path, output_wav: Path) -> Path:
    """Convert any supported audio to 16kHz mono PCM16 WAV for STT. Original is untouched."""
    src = validate_audio_file(audio_path)
    out = Path(output_wav)
    out.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        # For WAV input only, we can do a minimal stdlib conversion.
        if src.suffix.lower() == ".wav":
            _convert_wav_stdlib(src, out)
            return out
        raise ToolMissingError(
            "ffmpeg is required to prepare audio for transcription. Install ffmpeg or provide a 16kHz/compatible WAV file."
        )

    cmd = [
        ffmpeg,
        "-y",
        "-v",
        "error",
        "-i",
        str(src),
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(out),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0 or not out.is_file() or out.stat().st_size == 0:
        tail = (proc.stderr or proc.stdout or "ffmpeg could not decode this audio file.").strip().splitlines()[-1]
        raise SoctraError(f"Could not prepare audio for transcription: {tail}")
    return out


def _convert_wav_stdlib(src: Path, out: Path) -> None:
    """Best-effort WAV -> 16k mono PCM16 using stdlib (no ffmpeg)."""
    try:
        with wave.open(str(src), "rb") as wf:
            n_channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            n_frames = wf.getnframes()
            if sampwidth != 2:
                raise SoctraError("Only 16-bit PCM WAV files can be processed without ffmpeg.")
            raw = wf.readframes(n_frames)
    except wave.Error as exc:
        raise SoctraError(f"Could not read WAV audio: {exc}") from exc

    audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if n_channels > 1:
        audio = audio.reshape(-1, n_channels).mean(axis=1)

    target_sr = 16000
    if framerate != target_sr and framerate > 0 and audio.size > 0:
        # Linear resample (good enough for STT prep / waveform fallback)
        duration = audio.shape[0] / float(framerate)
        target_len = max(1, int(round(duration * target_sr)))
        x_old = np.linspace(0.0, 1.0, num=audio.shape[0], endpoint=False)
        x_new = np.linspace(0.0, 1.0, num=target_len, endpoint=False)
        audio = np.interp(x_new, x_old, audio).astype(np.float32)
        framerate = target_sr
    elif framerate == target_sr:
        pass
    else:
        framerate = target_sr

    pcm16 = np.clip(audio * 32768.0, -32768, 32767).astype(np.int16)
    out.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(framerate)
        wf.writeframes(pcm16.tobytes())


def extract_waveform_peaks(wav_path: Path, num_bars: int = 120) -> list[float]:
    """Read PCM16 WAV in chunks and return normalized [0..1] peaks. Safe for long audio."""
    p = Path(wav_path)
    if not p.is_file():
        raise SoctraError(f"WAV file not found for waveform extraction: {p}")
    try:
        with wave.open(str(p), "rb") as wf:
            n_channels = max(1, wf.getnchannels())
            sampwidth = wf.getsampwidth()
            n_frames = wf.getnframes()
            if n_frames <= 0:
                return [0.0] * num_bars
            if sampwidth != 2:
                # Unsupported width for lightweight waveform; return flat line rather than crash.
                return [0.05] * num_bars

            frames_per_bar = max(1, int(math.ceil(n_frames / float(num_bars))))
            peaks: list[float] = []
            remaining = n_frames
            while remaining > 0:
                take = min(frames_per_bar, remaining)
                raw = wf.readframes(take)
                if not raw:
                    break
                data = np.frombuffer(raw, dtype=np.int16)
                if n_channels > 1:
                    data = data.reshape(-1, n_channels).mean(axis=1)
                # Normalize int16 to 0..1 peak
                peak = float(np.max(np.abs(data))) / 32768.0 if data.size else 0.0
                peaks.append(max(0.0, min(1.0, peak)))
                remaining -= take

            if not peaks:
                peaks = [0.0] * num_bars
            # Pad/trim to exact num_bars
            if len(peaks) < num_bars:
                peaks.extend([peaks[-1]] * (num_bars - len(peaks)))
            elif len(peaks) > num_bars:
                # Downsample by grouping
                grouped: list[float] = []
                group = int(math.ceil(len(peaks) / float(num_bars)))
                for i in range(0, len(peaks), group):
                    grouped.append(max(peaks[i : i + group]))
                peaks = (grouped + [grouped[-1]] * num_bars)[:num_bars]

            # Soft-normalize so quiet speech still looks alive.
            max_peak = max(peaks) if peaks else 0.0
            if max_peak > 0:
                floor = 0.03
                peaks = [max(floor, p / max_peak) if p > 0 else 0.02 for p in peaks]
            return [round(float(p), 4) for p in peaks]
    except wave.Error as exc:
        raise SoctraError(f"Could not read WAV for waveform: {exc}") from exc
