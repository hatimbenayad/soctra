from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Iterable

from .models import AlignedWord, CaptionSegment, CaptionStyle

_SENTENCE_END_RE = re.compile(r"[\.!\?؟]+[\"')\]]?$")
_RTL_CHAR_RE = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")
_LTR_CHAR_RE = re.compile(r"[A-Za-z0-9]")


def _new_id(prefix: str = "seg") -> str:
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


def _clean_text(text: str) -> str:
    return " ".join(str(text or "").replace("\n", " ").split()).strip()


def is_rtl_text(text: str) -> bool:
    return bool(_RTL_CHAR_RE.search(text or ""))


def _hex_to_ass_color(hex_color: str, alpha: int = 0) -> str:
    c = (hex_color or "#FFFFFF").lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6:
        c = "FFFFFF"
    r = c[0:2]
    g = c[2:4]
    b = c[4:6]
    aa = max(0, min(255, int(alpha)))
    return f"&H{aa:02X}{b.upper()}{g.upper()}{r.upper()}"


def _hex_to_ass_inline_color(hex_color: str) -> str:
    """ASS inline override color without alpha byte: &HBBGGRR& (trailing &)."""
    c = (hex_color or "#FFFFFF").lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6:
        c = "FFFFFF"
    try:
        int(c, 16)
    except ValueError:
        c = "FFFFFF"
    r, g, b = c[0:2], c[2:4], c[4:6]
    return f"&H{b.upper()}{g.upper()}{r.upper()}&"


def _ass_escape(text: str) -> str:
    # Escape ASS override braces and backslashes; keep newlines out (single-line captions).
    t = str(text or "").replace("\\", "\\\\")
    t = t.replace("{", r"\{").replace("}", r"\}")
    t = t.replace("\n", " ").replace("\r", " ")
    return t


def _fmt_ass_time(seconds: float) -> str:
    s = max(0.0, float(seconds))
    h = int(s // 3600)
    m = int((s % 3600) // 60)
    sec = s % 60
    return f"{h}:{m:02d}:{sec:05.2f}"


def _normalize_words(words: Iterable[AlignedWord]) -> list[AlignedWord]:
    out: list[AlignedWord] = []
    for w in words:
        text = _clean_text(w.text)
        if not text:
            continue
        start = max(0.0, float(w.start))
        end = max(start, float(w.end))
        out.append(AlignedWord(text=text, start=start, end=end, confidence=w.confidence))
    # ensure monotonic
    last = 0.0
    for w in out:
        if w.start < last:
            w.start = last
        if w.end < w.start:
            w.end = w.start
        last = w.end
    return out


def _segment_text(words: list[AlignedWord]) -> str:
    return _clean_text(" ".join(w.text for w in words))


def _finalize_segment(words: list[AlignedWord], seg_id: str | None = None) -> CaptionSegment | None:
    ws = _normalize_words(words)
    if not ws:
        return None
    return CaptionSegment(
        id=seg_id or _new_id(),
        start=ws[0].start,
        end=max(ws[-1].end, ws[0].start),
        text=_segment_text(ws),
        words=ws,
    )


def group_words_into_segments(
    words: list[AlignedWord],
    max_words: int = 5,
    max_gap_sec: float = 0.75,
) -> list[CaptionSegment]:
    """Group aligned words into caption segments. Splits on pauses, punctuation, or max words."""
    ws = _normalize_words(words)
    if not ws:
        return []
    max_words = max(1, min(14, int(max_words)))
    segments: list[CaptionSegment] = []
    current: list[AlignedWord] = []

    for i, word in enumerate(ws):
        if current:
            gap = word.start - current[-1].end
            if gap > max_gap_sec:
                seg = _finalize_segment(current)
                if seg:
                    segments.append(seg)
                current = []

        current.append(word)
        is_last = i == len(ws) - 1
        ends_sentence = bool(_SENTENCE_END_RE.search(word.text))
        # For Arabic comma/question punctuation we also allow split when chunk is reasonably sized.
        ends_ar_phrase = word.text.endswith("،") or word.text.endswith("؟")

        should_split = False
        if is_last:
            should_split = True
        elif len(current) >= max_words:
            should_split = True
        elif ends_sentence and len(current) >= 2:
            should_split = True
        elif ends_ar_phrase and len(current) >= 3:
            should_split = True

        if should_split:
            seg = _finalize_segment(current)
            if seg:
                segments.append(seg)
            current = []

    if current:
        seg = _finalize_segment(current)
        if seg:
            segments.append(seg)
    return segments


def _refresh_segment(seg: CaptionSegment) -> CaptionSegment:
    seg.words = _normalize_words(seg.words)
    if seg.words:
        seg.start = seg.words[0].start
        seg.end = max(seg.words[-1].end, seg.start)
        seg.text = _segment_text(seg.words)
    else:
        seg.start = max(0.0, float(seg.start))
        seg.end = max(seg.start, float(seg.end))
        seg.text = _clean_text(seg.text)
    if not seg.id:
        seg.id = _new_id()
    return seg


def split_segment(segments: list[CaptionSegment], segment_id: str, word_index: int) -> list[CaptionSegment]:
    out: list[CaptionSegment] = []
    for seg in segments:
        if seg.id != segment_id:
            out.append(_refresh_segment(seg))
            continue
        ws = _normalize_words(seg.words)
        if len(ws) < 2:
            out.append(_refresh_segment(seg))
            continue
        # split before word_index; if invalid, split at midpoint
        if word_index <= 0 or word_index >= len(ws):
            word_index = len(ws) // 2
        left = _finalize_segment(ws[:word_index], seg_id=_new_id())
        right = _finalize_segment(ws[word_index:], seg_id=_new_id())
        if left:
            out.append(left)
        if right:
            out.append(right)
    return out


def merge_segments(segments: list[CaptionSegment], segment_id: str) -> list[CaptionSegment]:
    out: list[CaptionSegment] = []
    i = 0
    segs = [_refresh_segment(CaptionSegment.from_dict(s.to_dict())) for s in segments]
    while i < len(segs):
        seg = segs[i]
        if seg.id == segment_id and i + 1 < len(segs):
            nxt = segs[i + 1]
            merged = _finalize_segment([*seg.words, *nxt.words], seg_id=_new_id())
            if merged:
                out.append(merged)
            i += 2
            continue
        out.append(seg)
        i += 1
    return out


def update_segment_text(segments: list[CaptionSegment], segment_id: str, new_text: str) -> list[CaptionSegment]:
    out: list[CaptionSegment] = []
    for seg in segments:
        if seg.id != segment_id:
            out.append(_refresh_segment(seg))
            continue
        seg2 = _refresh_segment(CaptionSegment.from_dict(seg.to_dict()))
        tokens = _clean_text(new_text).split()
        if not tokens:
            seg2.text = ""
            seg2.words = []
            out.append(seg2)
            continue
        duration = max(0.2, seg2.end - seg2.start)
        # preserve existing per-word boundaries proportionally by token count
        n = len(tokens)
        step = duration / n
        new_words: list[AlignedWord] = []
        for i, tok in enumerate(tokens):
            start = seg2.start + i * step
            end = seg2.start + (i + 1) * step if i < n - 1 else seg2.start + duration
            new_words.append(AlignedWord(text=tok, start=start, end=end, confidence=None))
        seg2.words = new_words
        out.append(_refresh_segment(seg2))
    return out


def update_word(
    segments: list[CaptionSegment],
    segment_id: str,
    word_index: int,
    *,
    text: str | None = None,
    start: float | None = None,
    end: float | None = None,
) -> list[CaptionSegment]:
    out: list[CaptionSegment] = []
    for seg in segments:
        if seg.id != segment_id:
            out.append(_refresh_segment(seg))
            continue
        seg2 = _refresh_segment(CaptionSegment.from_dict(seg.to_dict()))
        if not (0 <= word_index < len(seg2.words)):
            out.append(seg2)
            continue
        w = seg2.words[word_index]
        if text is not None:
            w.text = _clean_text(text) or w.text
        if start is not None:
            w.start = max(0.0, float(start))
        if end is not None:
            w.end = max(0.0, float(end))
        if w.end < w.start:
            w.end = w.start
        # clamp to neighbors lightly to keep monotonic order
        if word_index > 0:
            prev = seg2.words[word_index - 1]
            if w.start < prev.end:
                # nudge previous end back a bit if there's room
                if prev.start < w.start:
                    prev.end = w.start
                else:
                    w.start = prev.end
        if word_index + 1 < len(seg2.words):
            nxt = seg2.words[word_index + 1]
            if w.end > nxt.start:
                if w.end < nxt.end:
                    nxt.start = w.end
                else:
                    w.end = nxt.start
        out.append(_refresh_segment(seg2))
    return out


def regroup_project_segments(words: list[AlignedWord], max_words: int) -> list[CaptionSegment]:
    return group_words_into_segments(words, max_words=max_words)


def _words_for_segment_text(seg: CaptionSegment) -> list[str]:
    # Prefer explicit word tokens; fallback to splitting text.
    toks = [w.text for w in seg.words if _clean_text(w.text)]
    if toks:
        return toks
    return _clean_text(seg.text).split()


def _iter_word_ranges(seg: CaptionSegment) -> list[tuple[AlignedWord, str]]:
    ws = _normalize_words(seg.words)
    if ws:
        return [(w, w.text) for w in ws]
    # fallback: fabricate from segment text
    toks = _clean_text(seg.text).split()
    if not toks:
        return []
    duration = max(0.2, seg.end - seg.start)
    step = duration / len(toks)
    out: list[tuple[AlignedWord, str]] = []
    for i, tok in enumerate(toks):
        start = seg.start + i * step
        end = seg.start + (i + 1) * step if i < len(toks) - 1 else seg.end
        out.append((AlignedWord(text=tok, start=start, end=end), tok))
    return out


def _rtl_visual_tokens(indexed_tokens: list[tuple[int, str]]) -> list[tuple[int, str, str]]:
    """Reorder logical tokens into visual LTR order for libass lines that contain inline tags.

    libass (FriBidi with default LTR base direction) lays tagged style runs out left-to-right,
    so we pre-order runs visually: reverse group order, reverse 'rtl' runs internally, and
    keep 'ltr' runs (embedded English) in forward reading order. Returns (orig_idx, tok, dir).
    """
    classified: list[tuple[int, str, str]] = []
    prev_dir = "rtl"
    for orig_idx, tok in indexed_tokens:
        t = tok or ""
        if _RTL_CHAR_RE.search(t):
            d = "rtl"
        elif _LTR_CHAR_RE.search(t):
            d = "ltr"
        else:
            d = prev_dir
        prev_dir = d
        classified.append((orig_idx, tok, d))

    groups: list[tuple[str, list[tuple[int, str]]]] = []
    for orig_idx, tok, d in classified:
        if groups and groups[-1][0] == d:
            groups[-1][1].append((orig_idx, tok))
        else:
            groups.append((d, [(orig_idx, tok)]))

    out: list[tuple[int, str, str]] = []
    for d, items in reversed(groups):
        seq = list(reversed(items)) if d == "rtl" else list(items)
        for orig_idx, tok in seq:
            out.append((orig_idx, tok, d))
    return out


def _pack_logical_lines(
    words: list[tuple[AlignedWord, str]], max_chars: int
) -> list[list[tuple[int, str]]]:
    """Greedily pack words into logical reading lines of at most max_chars characters."""
    lines: list[list[tuple[int, str]]] = []
    cur: list[tuple[int, str]] = []
    cur_len = 0
    for orig_idx, (_, tok) in enumerate(words):
        t = tok or ""
        add_len = len(t) if not cur else len(t) + 1
        if cur and cur_len + add_len > max_chars:
            lines.append(cur)
            cur = []
            cur_len = 0
            add_len = len(t)
        cur.append((orig_idx, t))
        cur_len += add_len
    if cur:
        lines.append(cur)
    return lines


def _format_rtl_ass_lines(
    words: list[tuple[AlignedWord, str]],
    *,
    active_indices: set[int],
    style_animation: str,
    hi_inline: str,
    base_inline: str,
    max_chars: int,
) -> str:
    """Format RTL caption text with per-token inline colors and LRM/BiDi isolation for libass."""
    formatted_lines: list[str] = []
    for line_items in _pack_logical_lines(words, max_chars):
        parts: list[str] = []
        for orig_idx, tok, tok_dir in _rtl_visual_tokens(line_items):
            tok_esc = _ass_escape(tok)
            rendered = f"\u202B{tok_esc}\u202C" if tok_dir == "rtl" else tok_esc
            if orig_idx in active_indices:
                if style_animation == "pop":
                    parts.append(
                        f"{{\\1c{hi_inline}\\fscx112\\fscy112\\t(0,90,\\fscx100\\fscy100)}}{rendered}"
                    )
                elif style_animation == "bounce":
                    parts.append(
                        f"{{\\1c{hi_inline}\\fscx120\\fscy85\\t(0,60,\\fscx94\\fscy110)\\t(60,140,\\fscx100\\fscy100)}}{rendered}"
                    )
                else:  # highlight or karaoke
                    parts.append(f"{{\\1c{hi_inline}}}{rendered}")
            else:
                if style_animation in {"pop", "bounce"}:
                    parts.append(f"{{\\1c{base_inline}\\fscx100\\fscy100}}{rendered}")
                else:
                    parts.append(f"{{\\1c{base_inline}}}{rendered}")
        formatted_lines.append("\u200E \u200E".join(parts))
    return r"\N".join(formatted_lines)


def build_mode8_ass(
    segments: list[CaptionSegment],
    style: CaptionStyle,
    ass_path: Path,
    *,
    rtl: bool = False,
    play_res_x: int = 1080,
    play_res_y: int = 1920,
) -> Path:
    """Write a 1080x1920 ASS caption file. Supports RTL, highlight/karaoke/pop/fade/bounce/none."""
    out = Path(ass_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    # Positioning
    if style.position == "top":
        alignment = 8
        margin_v = 220
    elif style.position == "center":
        alignment = 5
        margin_v = 0
    else:
        alignment = 2
        margin_v = 260
    margin_l = 72
    margin_r = 72
    usable_px = max(300, play_res_x - margin_l - margin_r)
    max_chars = max(14, int(usable_px / max(20.0, style.font_size * 0.54)))

    primary = _hex_to_ass_color(style.text_color, alpha=0)
    secondary = _hex_to_ass_color(style.highlight_color, alpha=0)
    hi_inline = _hex_to_ass_inline_color(style.highlight_color)
    base_inline = _hex_to_ass_inline_color(style.text_color)
    outline = _hex_to_ass_color(style.outline_color, alpha=0)
    back_alpha = int(round((1.0 - max(0.0, min(1.0, style.background_opacity))) * 255))
    # ASS color alpha: 00 opaque, FF transparent
    back = _hex_to_ass_color(style.background_color, alpha=back_alpha)
    shadow_alpha = 90
    shadow_color = _hex_to_ass_color("#000000", alpha=shadow_alpha)

    border_style = 3 if style.background_enabled else 1
    outline_w = max(0, int(style.outline_width))
    shadow_w = max(0, int(style.shadow_depth))

    # Arabic-friendly fallback when RTL requested
    font_name = style.font_family
    if rtl and font_name.lower() in {"inter", "instrument serif", "space grotesk", "jetbrains mono"}:
        # Keep user choice but prepend Arabic-capable fallback via fontname; player will fallback if missing.
        # Better to pick Cairo for RTL default.
        font_name = "Cairo"

    bold = -1 if int(style.font_weight) >= 700 else 0
    italic = 0
    underline = 0
    strikeout = 0
    scale_x = 100
    scale_y = 100
    spacing = 0
    angle = 0

    header = f"""[Script Info]
Title: Soctra Voice Studio Captions
ScriptType: v4.00+
PlayResX: {play_res_x}
PlayResY: {play_res_y}
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Default,{font_name},{int(style.font_size)},{primary},{secondary},{outline},{back},{bold},{italic},{underline},{strikeout},{scale_x},{scale_y},{spacing},{angle},{border_style},{outline_w},{shadow_w},{alignment},{margin_l},{margin_r},{margin_v},1
Style: Highlight,{font_name},{int(style.font_size)},{secondary},{primary},{outline},{back},{bold},{italic},{underline},{strikeout},{scale_x},{scale_y},{spacing},{angle},{border_style},{outline_w},{shadow_w},{alignment},{margin_l},{margin_r},{margin_v},1
Style: Karaoke,{font_name},{int(style.font_size)},{secondary},{primary},{outline},{back},{bold},{italic},{underline},{strikeout},{scale_x},{scale_y},{spacing},{angle},{border_style},{outline_w},{shadow_w},{alignment},{margin_l},{margin_r},{margin_v},1

[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
"""

    def wrap_rtl(text: str) -> str:
        if rtl or is_rtl_text(text):
            # RLE ... PDF embedding keeps mixed Arabic/English readable in ASS renderers.
            return "\u202B" + text + "\u202C"
        return text

    lines: list[str] = []
    for seg in segments:
        seg = _refresh_segment(CaptionSegment.from_dict(seg.to_dict()))
        if not seg.words and not _clean_text(seg.text):
            continue
        start = _fmt_ass_time(seg.start)
        end = _fmt_ass_time(max(seg.end, seg.start + 0.2))
        words = _iter_word_ranges(seg)
        if not words:
            continue

        if style.direction == "rtl":
            seg_is_rtl = True
        elif style.direction == "ltr":
            seg_is_rtl = False
        else:
            seg_is_rtl = bool(rtl) or is_rtl_text(seg.text)

        def _word_window(idx: int) -> tuple[float, float]:
            w = words[idx][0]
            w_start = max(seg.start, w.start)
            w_end = max(w_start + 0.05, min(seg.end, w.end))
            if idx + 1 < len(words):
                w_end = max(w_end, min(seg.end, words[idx + 1][0].start))
            else:
                w_end = max(w_end, seg.end)
            return w_start, w_end

        if seg_is_rtl:
            if style.animation == "karaoke":
                # Progressive right-to-left sweep via per-word windows (never \kf, which sweeps LTR).
                for idx in range(len(words)):
                    w_start, w_end = _word_window(idx)
                    text = _format_rtl_ass_lines(
                        words,
                        active_indices=set(range(idx + 1)),
                        style_animation="karaoke",
                        hi_inline=hi_inline,
                        base_inline=base_inline,
                        max_chars=max_chars,
                    )
                    lines.append(
                        f"Dialogue: 0,{_fmt_ass_time(w_start)},{_fmt_ass_time(w_end)},Default,,0,0,0,,{text}"
                    )
                continue

            if style.animation in {"highlight", "pop", "bounce"}:
                for idx in range(len(words)):
                    w_start, w_end = _word_window(idx)
                    text = _format_rtl_ass_lines(
                        words,
                        active_indices={idx},
                        style_animation=style.animation,
                        hi_inline=hi_inline,
                        base_inline=base_inline,
                        max_chars=max_chars,
                    )
                    lines.append(
                        f"Dialogue: 0,{_fmt_ass_time(w_start)},{_fmt_ass_time(w_end)},Default,,0,0,0,,{text}"
                    )
                continue

        if style.animation == "karaoke":
            # \kf sweeps from SecondaryColour (unsung = text_color) to PrimaryColour (sung = highlight_color).
            # Include trailing pause up to next word onset so later words stay synced to speech.
            chunks: list[str] = []
            for idx, (w, tok) in enumerate(words):
                if idx + 1 < len(words):
                    span = max(0.05, words[idx + 1][0].start - w.start)
                else:
                    span = max(0.05, w.end - w.start)
                dur_cs = max(1, int(round(span * 100)))
                chunks.append(f"{{\\kf{dur_cs}}}{_ass_escape(tok)}")
            text = wrap_rtl(" ".join(chunks))
            lines.append(f"Dialogue: 0,{start},{end},Karaoke,,0,0,0,,{text}")
            continue

        if style.animation == "highlight":
            # Render one Dialogue line per word window: active word highlighted, others base color.
            # Extend each window to next word start so captions never flicker during short pauses.
            for idx, (w, _) in enumerate(words):
                w_start = max(seg.start, w.start)
                w_end = max(w_start + 0.05, min(seg.end, w.end))
                if idx + 1 < len(words):
                    w_end = max(w_end, min(seg.end, words[idx + 1][0].start))
                else:
                    w_end = max(w_end, seg.end)
                parts: list[str] = []
                for j, (_, tok) in enumerate(words):
                    tok_esc = _ass_escape(tok)
                    if j == idx:
                        parts.append(f"{{\\1c{hi_inline}}}{tok_esc}{{\\1c{base_inline}}}")
                    else:
                        parts.append(tok_esc)
                text = wrap_rtl(" ".join(parts))
                lines.append(
                    f"Dialogue: 0,{_fmt_ass_time(w_start)},{_fmt_ass_time(w_end)},Default,,0,0,0,,{text}"
                )
            continue

        if style.animation == "pop":
            # Per-word pop: slight scale up then back (in place, no absolute position override).
            for idx, (w, _) in enumerate(words):
                w_start = max(seg.start, w.start)
                w_end = max(w_start + 0.05, min(seg.end, w.end))
                if idx + 1 < len(words):
                    w_end = max(w_end, min(seg.end, words[idx + 1][0].start))
                else:
                    w_end = max(w_end, seg.end)
                parts = []
                for j, (_, tok) in enumerate(words):
                    tok_esc = _ass_escape(tok)
                    if j == idx:
                        parts.append(
                            f"{{\\1c{hi_inline}\\fscx112\\fscy112\\t(0,90,\\fscx100\\fscy100)}}{tok_esc}{{\\1c{base_inline}\\fscx100\\fscy100}}"
                        )
                    else:
                        parts.append(tok_esc)
                text = wrap_rtl(" ".join(parts))
                lines.append(
                    f"Dialogue: 0,{_fmt_ass_time(w_start)},{_fmt_ass_time(w_end)},Default,,0,0,0,,{text}"
                )
            continue

        if style.animation == "bounce":
            # Per-word bounce: elastic scale + highlight without \move (which would override line position).
            for idx, (w, _) in enumerate(words):
                w_start = max(seg.start, w.start)
                w_end = max(w_start + 0.05, min(seg.end, w.end))
                if idx + 1 < len(words):
                    w_end = max(w_end, min(seg.end, words[idx + 1][0].start))
                else:
                    w_end = max(w_end, seg.end)
                parts = []
                for j, (_, tok) in enumerate(words):
                    tok_esc = _ass_escape(tok)
                    if j == idx:
                        parts.append(
                            f"{{\\1c{hi_inline}\\fscx120\\fscy85\\t(0,60,\\fscx94\\fscy110)\\t(60,140,\\fscx100\\fscy100)}}{tok_esc}{{\\1c{base_inline}\\fscx100\\fscy100}}"
                        )
                    else:
                        parts.append(tok_esc)
                text = wrap_rtl(" ".join(parts))
                lines.append(
                    f"Dialogue: 0,{_fmt_ass_time(w_start)},{_fmt_ass_time(w_end)},Default,,0,0,0,,{text}"
                )
            continue

        # fade or none
        prefix = r"{\fad(120,120)}" if style.animation == "fade" else ""
        text = wrap_rtl(" ".join(_ass_escape(tok) for _, tok in words))
        lines.append(f"Dialogue: 0,{start},{end},Default,,0,0,0,,{prefix}{text}")

    out.write_text(header + "\n".join(lines) + "\n", encoding="utf-8")
    return out
