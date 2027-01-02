from __future__ import annotations

import json
import re
from dataclasses import replace
from pathlib import Path
from typing import Callable, Sequence

from soctra.config import load_config
from soctra.image_prep import prepare_scene_image
from soctra.models import SoctraConfig, SoctraError, VoiceResult, VoiceSegment, WordTiming
from soctra.pipeline import ScriptScene
from soctra.video import SceneSpec
from soctra.voice_studio.audio import probe_audio_metadata, validate_audio_file
from soctra.voice_studio.captions import is_rtl_text
from soctra.voice_studio.models import AlignedWord, CaptionSegment
from soctra.voice_studio.transcribe_align import is_rtl_language, transcribe_and_align

StageCallback = Callable[[str, str], None] | None
_WORD_RE = re.compile(r"[\w]+", re.UNICODE)


def _norm_tokens(text: str) -> list[str]:
    return [m.group(0).casefold() for m in _WORD_RE.finditer(text or "")]


def _normalize_segments(segments: list[CaptionSegment]) -> list[CaptionSegment]:
    """Ensure monotonic, positive-duration segment/word timings (respect edited text/words)."""
    if not segments:
        raise SoctraError("Edited segments cannot be empty.")
    last = 0.0
    normalized: list[CaptionSegment] = []
    for i, raw in enumerate(segments):
        seg = CaptionSegment.from_dict(raw.to_dict())
        start = max(last, float(seg.start))
        end = max(start, float(seg.end))
        if not seg.words:
            tokens = [t for t in (seg.text or "").split() if t.strip()]
            if tokens:
                duration = max(0.2, end - start)
                step = duration / len(tokens)
                seg.words = [
                    AlignedWord(text=tok, start=start + idx * step, end=start + (idx + 1) * step)
                    for idx, tok in enumerate(tokens)
                ]
                end = max(end, seg.words[-1].end)
        fixed_words: list[AlignedWord] = []
        wlast = start
        for w in seg.words:
            wstart = max(wlast, float(w.start))
            wend = max(wstart, float(w.end))
            if wend == wstart:
                wend = wstart + 0.001
            fixed_words.append(AlignedWord(text=str(w.text or "").strip(), start=wstart, end=wend, confidence=w.confidence))
            wlast = wend
        if fixed_words:
            start = fixed_words[0].start
            end = max(end, fixed_words[-1].end)
        if end <= start:
            end = start + 0.2
        seg.start = start
        seg.end = end
        seg.words = [w for w in fixed_words if w.text.strip()]
        seg.text = str(seg.text or " ".join(w.text for w in seg.words)).strip()
        if not seg.text and seg.words:
            seg.text = " ".join(w.text for w in seg.words).strip()
        if not seg.id:
            seg.id = f"seg-{i + 1:04d}"
        normalized.append(seg)
        last = end
    if not normalized:
        raise SoctraError("Edited segments cannot be empty.")
    return normalized


def _caption_segments_from_result(result: dict) -> list[CaptionSegment]:
    out: list[CaptionSegment] = []
    for i, seg in enumerate(result.get("segments") or []):
        if isinstance(seg, CaptionSegment):
            item = CaptionSegment.from_dict(seg.to_dict())
        else:
            item = CaptionSegment.from_dict(seg)
        if not item.id:
            item.id = f"seg-{i + 1:04d}"
        out.append(item)
    return _normalize_segments(out)


def _voice_segments_from_caption_segments(segments: list[CaptionSegment]) -> tuple[list[VoiceSegment], list[WordTiming]]:
    voice_segments: list[VoiceSegment] = []
    all_words: list[WordTiming] = []
    for i, seg in enumerate(segments):
        words = [WordTiming(word=w.text, start=float(w.start), end=float(w.end)) for w in seg.words]
        all_words.extend(words)
        voice_segments.append(
            VoiceSegment(
                index=i,
                text=seg.text,
                start=float(seg.start),
                end=float(seg.end),
                duration=max(0.0, float(seg.end) - float(seg.start)),
                words=words,
            )
        )
    return voice_segments, all_words


def voice_result_from_recording(
    audio_path: Path,
    *,
    language: str | None = "auto",
    model_size: str | None = None,
    vad_filter: bool | None = None,
    use_whisperx: bool = True,
    output_dir: Path | None = None,
    stem: str = "recording",
    config: SoctraConfig | None = None,
    max_words_per_caption: int = 6,
    edited_segments: list[CaptionSegment] | None = None,
    on_stage: StageCallback = None,
) -> VoiceResult:
    """Build a VoiceResult from a user's real recording without Kokoro TTS."""
    cfg = config or load_config()
    src = validate_audio_file(Path(audio_path)).resolve()
    meta = probe_audio_metadata(src)
    duration = float(meta.get("duration") or 0.0)
    sample_rate = int(meta.get("sample_rate") or 48000)

    out_dir = Path(output_dir) if output_dir is not None else Path(cfg.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    eff_model = model_size or cfg.model_size
    eff_vad = cfg.vad_filter if vad_filter is None else bool(vad_filter)
    lang_arg = language or "auto"

    alignment_engine: str | None = None
    alignment_warning: str | None = None
    detected_lang = lang_arg

    if edited_segments:
        segments = _normalize_segments(list(edited_segments))
        alignment_engine = "edited"
        alignment_warning = None
        detected_lang = lang_arg
        rtl = is_rtl_language(detected_lang) or any(is_rtl_text(s.text) for s in segments)
    else:
        result = transcribe_and_align(
            src,
            temp_dir=cfg.temp_dir,
            language=lang_arg,
            model_size=eff_model,
            device=cfg.device,
            compute_type=cfg.compute_type,
            vad_filter=eff_vad,
            use_whisperx=use_whisperx,
            max_words_per_caption=max_words_per_caption,
            on_stage=on_stage,
        )
        segments = _caption_segments_from_result(result)
        alignment_engine = str(result.get("alignment_engine") or "faster-whisper")
        alignment_warning = result.get("alignment_warning")
        detected_lang = str(result.get("detected_language") or detected_lang or "en")
        rtl = bool(result.get("rtl")) or is_rtl_language(detected_lang) or any(is_rtl_text(s.text) for s in segments)

    voice_segments, words = _voice_segments_from_caption_segments(segments)
    total_duration = max(duration, float(words[-1].end) if words else 0.0, float(segments[-1].end) if segments else 0.0)
    if total_duration <= 0:
        raise SoctraError("Could not determine audio duration for the recording.")

    timing_path = out_dir / f"{stem}.timing.json"
    payload = {
        "audio_path": str(src),
        "sample_rate": sample_rate,
        "total_duration": round(total_duration, 3),
        "language": detected_lang,
        "voice": "user_recording",
        "source": "user_recording",
        "rtl": bool(rtl),
        "alignment_engine": alignment_engine,
        "alignment_warning": alignment_warning,
        "segments": [s.to_dict() for s in voice_segments],
        "words": [w.to_dict() for w in words],
    }
    timing_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    return VoiceResult(
        audio_path=src,
        sample_rate=sample_rate,
        total_duration=total_duration,
        language=detected_lang,
        voice="user_recording",
        segments=voice_segments,
        words=words,
        timing_json_path=timing_path,
    )


def load_voice_result(timing_json_path: Path) -> VoiceResult:
    """Load a VoiceResult from a timing JSON produced by voice_result_from_recording or synthesize_voice."""
    path = Path(timing_json_path)
    if not path.is_file():
        raise SoctraError(f"Timing JSON not found: {path}")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SoctraError(f"Invalid timing JSON: {path}") from exc

    audio_path = Path(str(data.get("audio_path") or "")).expanduser()
    if not audio_path.is_file():
        raise SoctraError(f"Recording referenced by timing JSON was not found: {audio_path}")

    segments: list[VoiceSegment] = []
    all_words: list[WordTiming] = []
    for i, seg in enumerate(data.get("segments") or []):
        raw_words = seg.get("words") or []
        words = [WordTiming(word=str(w.get("word") or ""), start=float(w.get("start") or 0.0), end=float(w.get("end") or 0.0)) for w in raw_words]
        start = float(seg.get("start") or (words[0].start if words else 0.0))
        end = float(seg.get("end") or (words[-1].end if words else start))
        if end < start:
            end = start
        segment = VoiceSegment(
            index=int(seg.get("index", i)),
            text=str(seg.get("text") or ""),
            start=start,
            end=end,
            duration=float(seg.get("duration") or max(0.0, end - start)),
            words=words,
        )
        segments.append(segment)
        all_words.extend(words)

    if not all_words:
        all_words = [WordTiming(word=str(w.get("word") or ""), start=float(w.get("start") or 0.0), end=float(w.get("end") or 0.0)) for w in (data.get("words") or [])]

    total_duration = float(data.get("total_duration") or (all_words[-1].end if all_words else (segments[-1].end if segments else 0.0)))
    if total_duration <= 0:
        raise SoctraError(f"Timing JSON has no usable duration: {path}")

    sample_rate = int(data.get("sample_rate") or 48000)
    language = str(data.get("language") or "auto")
    voice = str(data.get("voice") or "user_recording")
    return VoiceResult(
        audio_path=audio_path,
        sample_rate=sample_rate,
        total_duration=total_duration,
        language=language,
        voice=voice,
        segments=segments,
        words=all_words,
        timing_json_path=path,
    )


def _find_reveal_time(words: list[WordTiming], reveal_word: str | None, start: float) -> float | None:
    if not reveal_word:
        return None
    target = re.sub(r"[^\w]+", "", reveal_word, flags=re.UNICODE).casefold()
    if not target:
        return start + 0.3
    for w in words:
        cleaned = re.sub(r"[^\w]+", "", w.word, flags=re.UNICODE).casefold()
        if cleaned == target or (target and target in cleaned):
            return w.start
    return start + 0.3


def _align_scene_specs_to_voice(scenes: Sequence[SceneSpec], total_duration: float, voice_words: list[WordTiming]) -> list[SceneSpec]:
    aligned: list[SceneSpec] = []
    cursor = 0.0
    n = len(scenes)
    for idx, scene in enumerate(scenes):
        start = float(scene.start)
        end = float(scene.end)
        if idx == 0 and 0.0 <= start <= 0.15:
            start = 0.0
        start = max(cursor, min(start, total_duration))
        end = max(start, min(end, total_duration))
        remaining = n - idx - 1
        # reserve minimal room for following scenes
        max_end = total_duration - (remaining * 0.05)
        if end > max_end:
            end = max(start, max_end)
        if end <= start:
            # give it minimal slice (or collapse if no room)
            min_dur = 0.05 if total_duration - start >= 0.05 or remaining == 0 else max(0.0, total_duration - start)
            end = min(total_duration, start + min_dur)
            if end <= start and remaining == 0:
                end = total_duration
            if end <= start:
                end = min(total_duration, start + 0.001)
        if idx == n - 1:
            end = total_duration
        reveal_time = scene.reveal_time
        if reveal_time is None and scene.reveal_word:
            reveal_time = _find_reveal_time(voice_words, scene.reveal_word, start)
        aligned.append(
            replace(
                scene,
                start=round(start, 3),
                end=round(max(end, start + 0.001), 3),
                body=list(scene.body),
                output=list(scene.output),
                headers=list(scene.headers),
                rows=[list(r) for r in scene.rows],
                steps=list(scene.steps),
                step_icons=list(scene.step_icons),
                stats=[dict(s) for s in scene.stats],
                bars=[dict(b) for b in scene.bars],
                before=list(scene.before),
                after=list(scene.after),
                tiles=[dict(t) for t in scene.tiles],
                reveal_time=reveal_time,
                compare_left=list(scene.compare_left),
                compare_right=list(scene.compare_right),
                callouts=[dict(c) for c in scene.callouts],
                desk_meta=dict(scene.desk_meta),
                highlight_lines=list(scene.highlight_lines),
                insert_lines=[dict(x) for x in scene.insert_lines],
                code_annotations=[dict(x) for x in scene.code_annotations],
                layers=[dict(x) for x in scene.layers],
                camera_focus=dict(scene.camera_focus) if scene.camera_focus is not None else None,
                motion_tracks=[dict(x) for x in scene.motion_tracks],
            )
        )
        cursor = aligned[-1].end
    if aligned and aligned[-1].end != total_duration:
        last = aligned[-1]
        aligned[-1] = replace(last, end=round(max(last.start + 0.001, total_duration), 3))
    return aligned


def _best_token_window(narr_tokens: list[str], word_tokens: list[str], expected_start: int) -> tuple[int, int] | None:
    """Find best contiguous window in word_tokens for narr_tokens, biased near expected_start."""
    if not narr_tokens or not word_tokens:
        return None
    n = len(narr_tokens)
    if n > len(word_tokens):
        return None
    # Exact contiguous match search (first pass)
    best = None
    best_score = -10**9
    max_start = len(word_tokens) - n
    for start in range(0, max_start + 1):
        window = word_tokens[start:start + n]
        # exact sequence score
        exact = 1.0 if window == narr_tokens else 0.0
        # overlap score
        overlap = 0.0
        wi = 0
        for tok in narr_tokens:
            found = False
            for j in range(wi, min(len(window), wi + 3)):
                if window[j] == tok:
                    overlap += 1
                    wi = j + 1
                    found = True
                    break
            if not found:
                # loose contains
                if tok in window:
                    overlap += 0.5
        overlap /= max(1, n)
        dist = abs(start - expected_start)
        dist_penalty = dist / max(1, len(word_tokens))
        score = exact * 3.0 + overlap * 2.0 - dist_penalty
        # prefer matches that include first and last token
        if window and narr_tokens and window[0] == narr_tokens[0]:
            score += 0.4
        if window and narr_tokens and window[-1] == narr_tokens[-1]:
            score += 0.4
        if score > best_score:
            best_score = score
            best = (start, start + n - 1)
    # Require a minimally decent match; otherwise fallback
    if best is None:
        return None
    # confidence threshold: either exact-ish or decent overlap
    s0, s1 = best
    window = word_tokens[s0:s1 + 1]
    overlap = sum(1 for t in narr_tokens if t in window)
    if window == narr_tokens or overlap >= max(1, int(0.6 * len(narr_tokens))):
        return best
    return None


def _proportional_ranges(total: float, weights: list[float], min_dur: float = 0.2) -> list[tuple[float, float]]:
    n = len(weights)
    if n == 0:
        return []
    if total <= 0:
        return [(0.0, 0.0) for _ in weights]
    safe_min = min_dur if total >= min_dur * n else (total / n if n else 0.0)
    avail = max(0.0, total - safe_min * n)
    wsum = sum(weights) or float(n)
    durations = [safe_min + avail * (w / wsum) for w in weights]
    # numeric safety
    diff = total - sum(durations)
    if durations:
        durations[-1] += diff
    ranges: list[tuple[float, float]] = []
    cur = 0.0
    for i, d in enumerate(durations):
        start = cur
        end = total if i == n - 1 else cur + d
        if end < start:
            end = start
        ranges.append((start, end))
        cur = end
    # ensure contiguity
    fixed: list[tuple[float, float]] = []
    cur = 0.0
    for i, (s, e) in enumerate(ranges):
        s = cur if i > 0 else 0.0
        e = total if i == len(ranges) - 1 else max(s, e)
        fixed.append((s, e))
        cur = e
    if fixed:
        s0, _ = fixed[-1]
        fixed[-1] = (s0, total)
    return fixed


def _align_script_scenes_to_voice(
    scenes: Sequence[ScriptScene],
    voice_result: VoiceResult,
    *,
    cutout_cache: Path | None,
) -> list[SceneSpec]:
    total = float(voice_result.total_duration)
    words = list(voice_result.words)
    word_tokens = [_norm_tokens(w.word) for w in words]
    # Flatten token -> word index mapping (keep first token of each word)
    flat_tokens: list[str] = []
    token_word_idx: list[int] = []
    for wi, toks in enumerate(word_tokens):
        for tok in toks:
            flat_tokens.append(tok)
            token_word_idx.append(wi)

    ranges: list[tuple[float, float] | None] = [None] * len(scenes)
    if flat_tokens and words:
        cursor = 0
        for i, scene in enumerate(scenes):
            narr_tokens = _norm_tokens(scene.narration or "")
            if not narr_tokens:
                continue
            expected = int(round((i / max(1, len(scenes))) * max(0, len(flat_tokens) - 1)))
            # search window around expected but never go before cursor
            search_expected = max(cursor, expected)
            # try exact/near match near expected
            match = _best_token_window(narr_tokens, flat_tokens, search_expected)
            # also try from cursor if no good match
            if match is None and cursor != search_expected:
                match = _best_token_window(narr_tokens, flat_tokens, cursor)
            if match is not None:
                s_tok, e_tok = match
                # enforce forward progress loosely
                if s_tok < cursor and i > 0:
                    # allow slight overlap only if close; else reject
                    if cursor - s_tok > 2:
                        match = None
                if match is not None:
                    s_tok, e_tok = match
                    w_start = token_word_idx[s_tok]
                    w_end = token_word_idx[min(e_tok, len(token_word_idx) - 1)]
                    start_t = float(words[w_start].start)
                    end_t = float(words[w_end].end)
                    if end_t <= start_t:
                        end_t = min(total, start_t + 0.2)
                    ranges[i] = (max(0.0, start_t), min(total, end_t))
                    cursor = min(len(flat_tokens) - 1, e_tok + 1)

    # Fill missing ranges proportionally over gaps
    weights = [max(1, len((scene.narration or "").split())) for scene in scenes]
    resolved: list[tuple[float, float]] = [(0.0, 0.0)] * len(scenes)
    idx = 0
    while idx < len(scenes):
        if ranges[idx] is not None:
            resolved[idx] = ranges[idx]  # type: ignore[assignment]
            idx += 1
            continue
        # find gap [idx, j)
        j = idx
        while j < len(scenes) and ranges[j] is None:
            j += 1
        gap_start = resolved[idx - 1][1] if idx > 0 else 0.0
        gap_end = ranges[j][0] if j < len(scenes) and ranges[j] is not None else total
        if gap_end < gap_start:
            gap_end = gap_start
        gap_total = max(0.0, gap_end - gap_start)
        gap_ranges = _proportional_ranges(gap_total, weights[idx:j], min_dur=0.2 if gap_total >= 0.2 * (j - idx) else (gap_total / max(1, j - idx)))
        for k, (gs, ge) in enumerate(gap_ranges):
            resolved[idx + k] = (gap_start + gs, gap_start + ge)
        idx = j

    # Enforce contiguity and bounds
    final: list[tuple[float, float]] = []
    cur = 0.0
    min_scene = 0.2 if total >= 0.2 * len(scenes) else (total / max(1, len(scenes)))
    for i in range(len(scenes)):
        start = 0.0 if i == 0 else cur
        end = resolved[i][1]
        if i == len(scenes) - 1:
            end = total
        else:
            # keep some room for remaining scenes
            remaining = len(scenes) - i - 1
            max_end = total - remaining * min_scene
            end = min(max(end, start + min_scene), max_end)
        if end < start:
            end = start
        final.append((start, end))
        cur = end
    # final pass to ensure strict contiguity and non-zero durations
    fixed: list[tuple[float, float]] = []
    cur = 0.0
    for i, (s, e) in enumerate(final):
        s = 0.0 if i == 0 else cur
        e = total if i == len(final) - 1 else max(s + min_scene, e)
        if e > total:
            e = total
        if i == len(final) - 1:
            e = total
        if e <= s:
            e = min(total, s + max(0.001, min_scene))
        fixed.append((s, e))
        cur = e
    if fixed:
        # spread if we collapsed due to rounding
        last_s, _ = fixed[-1]
        fixed[-1] = (last_s, total)
        # if collapsed, do simple proportional fallback
        if any(e <= s for s, e in fixed) or fixed[0][0] != 0.0:
            fixed = _proportional_ranges(total, weights, min_dur=0.2 if total >= 0.2 * len(scenes) else (total / max(1, len(scenes))))

    specs: list[SceneSpec] = []
    for scene, (start, end) in zip(scenes, fixed):
        reveal_time = _find_reveal_time(voice_result.words, scene.reveal_word, start)
        prepared_img = (
            prepare_scene_image(scene.image_path, remove_background=scene.remove_background, cache_dir=cutout_cache)
            if scene.image_path is not None
            else None
        )
        specs.append(
            SceneSpec(
                type=scene.type,
                title=scene.title,
                start=round(float(start), 3),
                end=round(float(end), 3),
                icon=scene.icon,
                body=list(scene.body),
                code=scene.code,
                language=scene.language,
                command=scene.command,
                output=list(scene.output),
                headers=list(scene.headers),
                rows=[list(r) for r in scene.rows],
                badge=scene.badge,
                steps=list(scene.steps),
                step_icons=list(scene.step_icons),
                stats=[dict(s) for s in scene.stats],
                number=scene.number,
                prefix=scene.prefix,
                suffix=scene.suffix,
                bars=[dict(b) for b in scene.bars],
                before=list(scene.before),
                after=list(scene.after),
                tiles=[dict(t) for t in scene.tiles],
                quote_author=scene.quote_author,
                ghost=scene.ghost,
                invert=scene.invert,
                illustration_id=scene.illustration_id,
                illustration_animation=scene.illustration_animation,
                opens_loop=scene.opens_loop,
                closes_loop=scene.closes_loop,
                reveal_word=scene.reveal_word,
                reveal_time=reveal_time,
                loop_tease=scene.loop_tease,
                layout=scene.layout,
                mockup=scene.mockup,
                screenshot=scene.screenshot,
                sublabel=scene.sublabel,
                compare_left=list(scene.compare_left),
                compare_right=list(scene.compare_right),
                callouts=[dict(c) for c in scene.callouts],
                accent_color=scene.accent_color,
                visual_kind=scene.visual_kind,
                screen_kind=scene.screen_kind,
                ink_markup=scene.ink_markup,
                desk_meta=dict(scene.desk_meta),
                image_path=prepared_img,
                image_mode=scene.image_mode,
                avatar_pose=scene.avatar_pose,
                avatar_scale=scene.avatar_scale,
                media_path=scene.media_path,
                stamp_text=scene.stamp_text,
                highlight_lines=list(scene.highlight_lines),
                insert_lines=[dict(x) for x in scene.insert_lines],
                code_annotations=[dict(x) for x in scene.code_annotations],
                part_badge=scene.part_badge,
                layers=[dict(x) for x in scene.layers],
                depth_map_path=scene.depth_map_path,
                camera_focus=dict(scene.camera_focus) if scene.camera_focus is not None else None,
                motion_tracks=[dict(x) for x in scene.motion_tracks],
                trigger_word=scene.trigger_word,
                custom_id=scene.custom_id,
            )
        )
    if specs:
        # Ensure contiguity exactly
        specs[0].start = 0.0
        for i in range(len(specs) - 1):
            specs[i + 1].start = specs[i].end
        specs[-1].end = round(total, 3)
        for s in specs:
            if s.end <= s.start:
                s.end = round(min(total, s.start + 0.001), 3)
        specs[-1].end = round(total, 3)
    return specs


def align_scenes_to_voice(
    scenes: Sequence[ScriptScene | SceneSpec],
    voice_result: VoiceResult,
    *,
    cutout_cache: Path | None = None,
) -> list[SceneSpec]:
    """Align authored scenes to a real recorded voice timeline."""
    if not scenes:
        raise SoctraError("Cannot align an empty scene list to voice.")
    total = float(voice_result.total_duration)
    if total <= 0:
        raise SoctraError("Voice duration must be greater than zero.")

    first = scenes[0]
    if isinstance(first, SceneSpec):
        if not all(isinstance(s, SceneSpec) for s in scenes):
            raise SoctraError("Scene list must contain only SceneSpec or only ScriptScene items.")
        return _align_scene_specs_to_voice(list(scenes), total, list(voice_result.words))  # type: ignore[arg-type]

    if not all(isinstance(s, ScriptScene) for s in scenes):
        raise SoctraError("Scene list must contain only SceneSpec or only ScriptScene items.")
    return _align_script_scenes_to_voice(list(scenes), voice_result, cutout_cache=cutout_cache)  # type: ignore[arg-type]
