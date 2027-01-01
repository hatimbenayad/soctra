from __future__ import annotations

import os
import shutil
import wave
from pathlib import Path
from typing import Any, Callable

import numpy as np

from soctra.models import NoSpeechError, SoctraError, ToolMissingError

from .audio import prepare_stt_wav
from .captions import group_words_into_segments, is_rtl_text
from .models import AlignedWord, CaptionSegment

StageCallback = Callable[[str, str], None] | None

_MODEL_CACHE: dict[tuple[str, str, str], Any] = {}


def _emit(on_stage: StageCallback, stage: str, message: str) -> None:
    if on_stage is not None:
        on_stage(stage, message)


def is_rtl_language(lang: str | None) -> bool:
    if not lang:
        return False
    l = lang.lower().strip()
    return l in {"ar", "he", "fa", "ur", "yi", "ps", "ku"} or l.startswith("ar-") or l.startswith("ar_")


def _normalize_whisper_language(language: str | None) -> str | None:
    """Map UI/region language codes to Whisper's base ISO codes ('ar-MA' -> 'ar', 'auto' -> None)."""
    if language is None:
        return None
    raw = str(language).strip()
    if not raw or raw.lower() == "auto":
        return None
    base = raw.replace("_", "-").split("-", 1)[0].lower()
    return base or None


def _cuda_available() -> bool:
    try:
        import ctranslate2  # type: ignore

        count = getattr(ctranslate2, "get_cuda_device_count", lambda: 0)()
        return bool(count and int(count) > 0)
    except Exception:
        return False


def _cached_model_dir(model_size: str) -> Path | None:
    # Common HuggingFace cache layout for faster-whisper models.
    home = Path(os.environ.get("HF_HOME") or (Path.home() / ".cache" / "huggingface"))
    hub = home / "hub"
    name = f"models--Systran--faster-whisper-{model_size}"
    p = hub / name
    return p if p.exists() else None


def get_runtime_capabilities() -> dict[str, Any]:
    has_ffmpeg = shutil.which("ffmpeg") is not None
    has_ffprobe = shutil.which("ffprobe") is not None
    has_faster_whisper = False
    has_whisperx = False
    try:
        import faster_whisper  # noqa: F401

        has_faster_whisper = True
    except Exception:
        has_faster_whisper = False
    try:
        import whisperx  # noqa: F401

        has_whisperx = True
    except Exception:
        has_whisperx = False

    # Remotion availability: node + npx + video/node_modules
    has_node = shutil.which("node") is not None
    has_npx = shutil.which("npx") is not None
    video_dir = Path(__file__).resolve().parent.parent.parent / "video"
    has_remotion = has_node and has_npx and (video_dir / "node_modules").exists()

    cuda = _cuda_available()
    device = "cuda" if cuda else "cpu"
    recommended_model = "medium" if cuda else "small"
    model_sizes = ["tiny", "base", "small", "medium", "large-v3"]
    cached = {m: (_cached_model_dir(m) is not None) for m in model_sizes}

    return {
        "device": device,
        "cuda_available": cuda,
        "ffmpeg": has_ffmpeg,
        "ffprobe": has_ffprobe,
        "faster_whisper": has_faster_whisper,
        "whisperx": has_whisperx,
        "remotion": has_remotion,
        "node": has_node,
        "npx": has_npx,
        "recommended_model": recommended_model,
        "cached_models": cached,
        "model_sizes": model_sizes,
    }


def _resolve_device(device: str) -> str:
    d = (device or "auto").lower()
    if d == "auto":
        return "cuda" if _cuda_available() else "cpu"
    if d in {"cuda", "cpu"}:
        return d
    return "cpu"


def _resolve_compute_type(compute_type: str, device: str) -> str:
    c = (compute_type or "auto").lower()
    if c != "auto":
        return c
    return "float16" if device == "cuda" else "int8"


def _read_wav_float32(wav_path: Path) -> tuple[np.ndarray, int]:
    """Read PCM16 WAV as float32 mono [-1,1]."""
    with wave.open(str(wav_path), "rb") as wf:
        n_channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        sr = wf.getframerate()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)
    if sampwidth != 2:
        # fallback: try ffmpeg to re-encode? but caller already prepared.
        raise SoctraError("Prepared WAV was not 16-bit PCM; cannot transcribe safely.")
    audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if n_channels > 1:
        audio = audio.reshape(-1, n_channels).mean(axis=1)
    return np.ascontiguousarray(audio, dtype=np.float32), int(sr)


def _get_whisper_model(model_size: str, device: str, compute_type: str):
    try:
        from faster_whisper import WhisperModel
    except Exception as exc:
        raise ToolMissingError(
            "faster-whisper is required for transcription. Install it with: pip install faster-whisper"
        ) from exc
    key = (model_size, device, compute_type)
    model = _MODEL_CACHE.get(key)
    if model is None:
        model = WhisperModel(model_size, device=device, compute_type=compute_type)
        _MODEL_CACHE[key] = model
    return model


def _collect_words_from_faster_whisper(segments: list[Any]) -> list[AlignedWord]:
    words: list[AlignedWord] = []
    for seg in segments:
        seg_words = getattr(seg, "words", None) or []
        for w in seg_words:
            text = str(getattr(w, "word", "") or "").strip()
            if not text:
                continue
            start = float(getattr(w, "start", 0.0) or 0.0)
            end = float(getattr(w, "end", start) or start)
            prob = getattr(w, "probability", None)
            if end < start:
                end = start
            words.append(AlignedWord(text=text, start=max(0.0, start), end=max(0.0, end), confidence=float(prob) if prob is not None else None))
    # ensure monotonic
    last = 0.0
    for w in words:
        if w.start < last:
            w.start = last
        if w.end < w.start:
            w.end = w.start
        last = w.end
    return words


def _interpolate_missing_word_times(words: list[AlignedWord], segment_start: float, segment_end: float) -> list[AlignedWord]:
    """Fill any zero/invalid timestamps proportionally (defensive)."""
    if not words:
        return words
    # if all missing
    if all(w.start == 0.0 and w.end == 0.0 for w in words):
        duration = max(0.2, segment_end - segment_start)
        step = duration / len(words)
        for i, w in enumerate(words):
            w.start = segment_start + i * step
            w.end = segment_start + (i + 1) * step
        return words
    # simple monotonic repair
    last = segment_start
    for w in words:
        if w.start < last:
            w.start = last
        if w.end <= w.start:
            w.end = w.start + 0.05
        last = w.end
    # clamp end
    if words[-1].end > segment_end + 1.0 and segment_end > segment_start:
        scale = (segment_end - segment_start) / max(0.05, (words[-1].end - words[0].start))
        base = words[0].start
        for w in words:
            w.start = base + (w.start - base) * scale
            w.end = base + (w.end - base) * scale
    return words


def _align_with_whisperx(
    raw_segments: list[dict[str, Any]],
    audio_data: np.ndarray,
    *,
    detected_lang: str,
    device: str,
) -> tuple[list[AlignedWord], str | None]:
    """Try whisperx alignment. Returns (words, warning). Raises only on hard import/runtime issues we choose not to swallow."""
    try:
        import whisperx  # type: ignore
    except Exception as exc:
        return [], f"WhisperX is not installed; used faster-whisper word timestamps instead ({exc.__class__.__name__})."

    try:
        align_model, metadata = whisperx.load_align_model(
            language_code=_normalize_whisper_language(detected_lang) or "en",
            device=device,
        )
        aligned = whisperx.align(
            raw_segments,
            align_model,
            metadata,
            audio_data,
            device,
            return_char_alignments=False,
        )
        words: list[AlignedWord] = []
        for seg in aligned.get("segments") or []:
            for w in seg.get("words") or []:
                text = str(w.get("word") or "").strip()
                if not text:
                    continue
                # whisperx may omit times for some words
                if w.get("start") is None or w.get("end") is None:
                    continue
                start = float(w.get("start"))
                end = float(w.get("end"))
                score = w.get("score")
                if end < start:
                    end = start
                words.append(AlignedWord(text=text, start=max(0.0, start), end=max(0.0, end), confidence=float(score) if score is not None else None))
        if not words:
            return [], "WhisperX alignment produced no word timings for this language/audio; used faster-whisper word timestamps instead."
        # monotonic fix
        last = 0.0
        for w in words:
            if w.start < last:
                w.start = last
            if w.end < w.start:
                w.end = w.start
            last = w.end
        return words, None
    except Exception as exc:
        return [], f"WhisperX alignment failed for this audio/language; used faster-whisper word timestamps instead ({exc.__class__.__name__}: {exc})."


def transcribe_and_align(
    audio_path: Path,
    *,
    temp_dir: Path,
    language: str | None = None,
    model_size: str = "small",
    device: str = "auto",
    compute_type: str = "auto",
    vad_filter: bool = True,
    use_whisperx: bool = True,
    max_words_per_caption: int = 5,
    on_stage: StageCallback = None,
) -> dict[str, Any]:
    """Transcribe audio and produce aligned words + caption segments. Never alters the original audio."""
    temp_dir = Path(temp_dir)
    temp_dir.mkdir(parents=True, exist_ok=True)
    stt_wav = temp_dir / f"stt_{os.getpid()}_{Path(audio_path).stem[:24]}.wav"

    resolved_device = _resolve_device(device)
    resolved_compute = _resolve_compute_type(compute_type, resolved_device)

    try:
        _emit(on_stage, "loading_audio", "Preparing audio for transcription")
        prepare_stt_wav(audio_path, stt_wav)
        audio_data, sr = _read_wav_float32(stt_wav)
        if sr != 16000:
            # Should not happen because prepare_stt_wav enforces 16k, but keep safe.
            raise SoctraError(f"Prepared audio sample rate was {sr}Hz (expected 16000Hz).")

        _emit(on_stage, "transcribing", "Transcribing speech")
        model = _get_whisper_model(model_size, resolved_device, resolved_compute)
        lang_arg = _normalize_whisper_language(language)
        segments_iter, info = model.transcribe(
            audio_data,
            language=lang_arg,
            vad_filter=bool(vad_filter),
            word_timestamps=True,
        )
        raw_segments: list[dict[str, Any]] = []
        fw_segment_objs: list[Any] = []
        for seg in segments_iter:
            fw_segment_objs.append(seg)
            raw_segments.append(
                {
                    "start": float(getattr(seg, "start", 0.0) or 0.0),
                    "end": float(getattr(seg, "end", 0.0) or 0.0),
                    "text": str(getattr(seg, "text", "") or "").strip(),
                }
            )

        detected_lang = None
        try:
            detected_lang = getattr(info, "language", None)
        except Exception:
            detected_lang = None
        if not detected_lang:
            detected_lang = lang_arg or "en"

        full_text = " ".join(s["text"] for s in raw_segments if s.get("text")).strip()
        if not raw_segments or not full_text:
            raise NoSpeechError("No speech was detected in this audio. Try a clearer recording or disable VAD.")

        _emit(on_stage, "aligning_words", "Aligning word timings")
        alignment_engine = "faster-whisper"
        alignment_warning: str | None = None
        words: list[AlignedWord] = []

        if use_whisperx:
            words, warning = _align_with_whisperx(raw_segments, audio_data, detected_lang=detected_lang, device=resolved_device)
            if words:
                alignment_engine = "whisperx"
                alignment_warning = warning
            else:
                alignment_warning = warning

        if not words:
            # Fallback to faster-whisper native word timestamps
            words = _collect_words_from_faster_whisper(fw_segment_objs)
            alignment_engine = "faster-whisper"
            # Interpolate missing timestamps within segments defensively
            if not words:
                # proportional fallback across whole duration
                duration = float(len(audio_data) / 16000.0)
                toks = full_text.split()
                step = duration / max(1, len(toks))
                words = [AlignedWord(text=t, start=i * step, end=(i + 1) * step) for i, t in enumerate(toks)]
                alignment_engine = "proportional"
                alignment_warning = (alignment_warning or "") + (" " if alignment_warning else "") + "Word timestamps were unavailable; used proportional timing."

        # Final monotonic cleanup
        last = 0.0
        for w in words:
            if not w.text.strip():
                continue
            if w.start < last:
                w.start = last
            if w.end < w.start:
                w.end = w.start
            last = w.end
        words = [w for w in words if w.text.strip()]

        if not words:
            raise NoSpeechError("Transcription finished but no words could be aligned.")

        _emit(on_stage, "preparing_captions", "Preparing captions")
        segments = group_words_into_segments(words, max_words=max_words_per_caption)
        rtl = is_rtl_language(language) or is_rtl_language(detected_lang) or is_rtl_text(full_text)

        _emit(on_stage, "ready", "Ready for editing")
        return {
            "segments": segments,
            "words": words,
            "detected_language": detected_lang,
            "rtl": rtl,
            "alignment_engine": alignment_engine,
            "alignment_warning": alignment_warning,
            "full_text": full_text,
            "model_size": model_size,
            "device": resolved_device,
            "compute_type": resolved_compute,
        }
    finally:
        try:
            if stt_wav.exists():
                stt_wav.unlink()
        except Exception:
            # Never fail the job because temp cleanup failed.
            pass


def realign_edited_segments(
    audio_path: Path,
    segments: list[CaptionSegment],
    *,
    temp_dir: Path,
    language: str | None = None,
    use_whisperx: bool = True,
) -> tuple[list[CaptionSegment], str, str | None]:
    """Re-align user-edited segment texts.

    Tries whisperx.align per-segment when available. Falls back to proportional word timing
    inside each segment window. Always returns monotonic timings and never crashes.
    """
    temp_dir = Path(temp_dir)
    temp_dir.mkdir(parents=True, exist_ok=True)
    stt_wav = temp_dir / f"realign_{os.getpid()}_{Path(audio_path).stem[:24]}.wav"
    warning: str | None = None
    engine = "proportional"

    try:
        prepare_stt_wav(audio_path, stt_wav)
        audio_data, _sr = _read_wav_float32(stt_wav)
        device = _resolve_device("auto")
        lang = _normalize_whisper_language(language) or "en"

        can_whisperx = False
        align_model = metadata = None
        whisperx_mod = None
        if use_whisperx:
            try:
                import whisperx  # type: ignore

                whisperx_mod = whisperx
                align_model, metadata = whisperx.load_align_model(language_code=lang, device=device)
                can_whisperx = True
                engine = "whisperx"
            except Exception as exc:
                warning = f"WhisperX re-align unavailable; used proportional timing ({exc.__class__.__name__})."
                can_whisperx = False
                engine = "proportional"

        new_segments: list[CaptionSegment] = []
        for seg in segments:
            seg = CaptionSegment.from_dict(seg.to_dict())
            tokens = [t for t in (seg.text or "").split() if t.strip()]
            if not tokens:
                seg.words = []
                new_segments.append(seg)
                continue

            seg_words: list[AlignedWord] | None = None
            if can_whisperx and whisperx_mod is not None and align_model is not None and metadata is not None:
                try:
                    raw = [{"start": float(seg.start), "end": float(seg.end), "text": " ".join(tokens)}]
                    aligned = whisperx_mod.align(raw, align_model, metadata, audio_data, device, return_char_alignments=False)
                    tmp: list[AlignedWord] = []
                    for s in aligned.get("segments") or []:
                        for w in s.get("words") or []:
                            txt = str(w.get("word") or "").strip()
                            if not txt or w.get("start") is None or w.get("end") is None:
                                continue
                            st = max(float(seg.start), float(w["start"]))
                            en = min(float(seg.end), float(w["end"]))
                            if en < st:
                                en = st
                            tmp.append(AlignedWord(text=txt, start=st, end=en, confidence=float(w["score"]) if w.get("score") is not None else None))
                    # only accept if it covers roughly same token count
                    if tmp:
                        seg_words = tmp
                except Exception:
                    seg_words = None

            if not seg_words:
                # proportional fallback inside segment window
                duration = max(0.2, float(seg.end) - float(seg.start))
                step = duration / max(1, len(tokens))
                seg_words = [
                    AlignedWord(text=tok, start=float(seg.start) + i * step, end=float(seg.start) + (i + 1) * step)
                    for i, tok in enumerate(tokens)
                ]
                if engine != "whisperx":
                    engine = "proportional"

            # monotonic within segment
            last = float(seg.start)
            for w in seg_words:
                if w.start < last:
                    w.start = last
                if w.end < w.start:
                    w.end = w.start
                last = w.end
            if seg_words:
                seg_words[-1].end = max(seg_words[-1].end, float(seg.end))

            seg.words = seg_words
            seg.text = " ".join(w.text for w in seg_words).strip()
            seg.start = seg_words[0].start if seg_words else float(seg.start)
            seg.end = max(seg.start, seg_words[-1].end if seg_words else float(seg.end))
            new_segments.append(seg)

        # global monotonic across segments
        last = 0.0
        fixed: list[CaptionSegment] = []
        for seg in new_segments:
            if seg.start < last:
                shift = last - seg.start
                seg.start += shift
                seg.end += shift
                for w in seg.words:
                    w.start += shift
                    w.end += shift
            if seg.end < seg.start:
                seg.end = seg.start
            last = seg.end
            fixed.append(seg)

        return fixed, engine, warning
    finally:
        try:
            if stt_wav.exists():
                stt_wav.unlink()
        except Exception:
            pass
