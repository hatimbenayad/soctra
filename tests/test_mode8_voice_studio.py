from __future__ import annotations

import hashlib
import http.client
import inspect
import io
import json
import math
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import wave
from http.server import ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest
from PIL import Image

from soctra import cli as cli_module
from soctra.models import NoSpeechError, SoctraError, ToolMissingError
from soctra.motion_check import MotionRuleError, validate_motion_rules
from soctra.studio_server import MAX_UPLOAD_BYTES, StudioRequestHandler, _parse_multipart
from soctra.voice_studio import transcribe_align as ta_module
from soctra.voice_studio import jobs as jobs_module
from soctra.voice_studio.audio import (
    SUPPORTED_AUDIO_EXTENSIONS,
    SUPPORTED_BG_IMAGE_EXTENSIONS,
    SUPPORTED_BG_VIDEO_EXTENSIONS,
    extract_waveform_peaks,
    prepare_stt_wav,
    probe_audio_metadata,
    validate_audio_file,
)
from soctra.voice_studio.captions import (
    build_mode8_ass,
    group_words_into_segments,
    merge_segments,
    regroup_project_segments,
    split_segment,
    update_segment_text,
    update_word,
)
from soctra.voice_studio.jobs import VoiceStudioManager
from soctra.voice_studio.models import (
    BACKGROUND_GRADIENT_PRESETS,
    CAPTION_PRESETS,
    SOCTRA_MODES_CATALOG,
    AlignedWord,
    AudioMetadata,
    BackgroundSpec,
    CaptionSegment,
    CaptionStyle,
    VoiceJobStatus,
    VoiceStudioProject,
)
from soctra.voice_studio.render import (
    generate_background_image,
    render_voice_studio_ffmpeg,
    render_voice_studio_video,
)
from soctra.voice_studio.transcribe_align import (
    get_runtime_capabilities,
    is_rtl_language,
    is_rtl_text,
    realign_edited_segments,
    transcribe_and_align,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def make_wav(path: Path, duration: float = 2.0, sr: int = 16000, freq: float = 440.0) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    n = int(duration * sr)
    t = np.arange(n, dtype=np.float32) / float(sr)
    # envelope-modulated tone so waveform peaks vary
    env = 0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 3 * t))
    samples = (0.5 * env * np.sin(2 * np.pi * freq * t) * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(samples.tobytes())
    return path


def sha256_file(path: Path) -> str:
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def sample_words() -> list[AlignedWord]:
    texts = ["Hello", "world", ".", "This", "is", "Soctra", "Voice", "Studio", "today"]
    # avoid punctuation-only word weirdness by using natural tokens
    texts = ["Hello", "world.", "This", "is", "Soctra", "Voice", "Studio", "today", "friend"]
    return [AlignedWord(text=t, start=round(i * 0.3, 3), end=round(i * 0.3 + 0.25, 3)) for i, t in enumerate(texts)]


# ---------------------------------------------------------------------------
# 1. Models & presets
# ---------------------------------------------------------------------------

class TestModels:
    def test_audio_metadata_roundtrip(self):
        m = AudioMetadata(
            filename="a.wav",
            path="C:/x/a.wav",
            size_bytes=1234,
            duration=2.5,
            sample_rate=16000,
            channels=1,
            codec="pcm_s16le",
            format_name="wav",
            waveform_peaks=[0.1, 0.9, 1.5, -0.2],
        )
        d = m.to_dict()
        m2 = AudioMetadata.from_dict(d)
        assert m2.filename == "a.wav"
        assert m2.sample_rate == 16000
        assert m2.waveform_peaks == [0.1, 0.9, 1.0, 0.0]

    def test_aligned_word_roundtrip(self):
        w = AlignedWord(text="مرحبا", start=1.0, end=0.5, confidence=0.98)
        w2 = AlignedWord.from_dict(w.to_dict())
        assert w2.text == "مرحبا"
        assert w2.end >= w2.start  # clamped
        assert w2.confidence == pytest.approx(0.98)

    def test_segment_style_background_project_roundtrip(self):
        w = AlignedWord(text="hello", start=0.0, end=0.4)
        seg = CaptionSegment(id="seg1", start=0.0, end=0.4, text="hello", words=[w])
        assert CaptionSegment.from_dict(seg.to_dict()).words[0].text == "hello"

        s = CaptionStyle.from_preset("classic")
        assert s.preset == "classic"
        assert s.background_enabled is True
        s2 = CaptionStyle.from_dict(s.to_dict())
        assert s2.to_dict() == s.to_dict()

        # bad direction / color sanitized
        s_bad = CaptionStyle.from_dict({"direction": "diagonal", "position": "under", "animation": "warp", "text_color": "zzz"})
        assert s_bad.direction == "auto"
        assert s_bad.position == "bottom"
        assert s_bad.animation == "highlight"
        assert s_bad.text_color == "#FFFFFF"

        bg = BackgroundSpec(kind="weird", soctra_theme="unknown", gradient_angle=500)
        bg2 = BackgroundSpec.from_dict(bg.to_dict())
        assert bg2.kind == "gradient"
        assert bg2.soctra_theme == "paper_grid"
        assert 0 <= bg2.gradient_angle <= 360

        proj = VoiceStudioProject(
            project_id="abcdef123456",
            audio=AudioMetadata(filename="a.wav", path="/tmp/a.wav", duration=3.0),
            segments=[seg],
            words=[w],
            rtl=True,
        )
        p2 = VoiceStudioProject.from_dict(json.loads(json.dumps(proj.to_dict())))
        assert p2.project_id == "abcdef123456"
        assert p2.rtl is True
        assert p2.style.preset == "bold_tiktok"
        assert p2.segments[0].id == "seg1"

        job = VoiceJobStatus(job_id="123456789abc", project_id="abcdef123456", kind="transcribe", stage="loading_audio", message="Loading")
        j2 = VoiceJobStatus(**job.to_dict())
        assert j2.stage == "loading_audio"
        assert j2.done is False

    def test_presets_and_catalog(self):
        expected = {"classic", "bold_tiktok", "word_highlight", "karaoke", "minimal_pro", "large_centered"}
        assert set(CAPTION_PRESETS.keys()) == expected
        for k, p in CAPTION_PRESETS.items():
            st = CaptionStyle.from_preset(k)
            assert st.preset == k
            assert p["font_size"] >= 30
        assert len(BACKGROUND_GRADIENT_PRESETS) == 5
        labels = [m["label"] for m in SOCTRA_MODES_CATALOG]
        assert labels == [
            "Default",
            "Mode 2 — Swiss Editorial",
            "Mode 5 — Editorial Desk",
            "Mode 6 — Visual Storyteller",
            "Mode 7 — Creator",
            "Mode 8 — Voice Studio",
        ]
        m8 = [m for m in SOCTRA_MODES_CATALOG if m["id"] == "mode8"][0]
        assert m8["description"] == "Transform your own voice recordings into professionally captioned short-form videos."

    def test_zero_values_preserved_in_from_dict(self):
        st = CaptionStyle.from_dict({"outline_width": 0, "shadow_depth": 0, "background_opacity": 0.0})
        assert st.outline_width == 0
        assert st.shadow_depth == 0
        assert st.background_opacity == 0.0
        bg = BackgroundSpec.from_dict({"gradient_angle": 0})
        assert bg.gradient_angle == 0
        # None still falls back to defaults rather than crashing
        st2 = CaptionStyle.from_dict({"outline_width": None, "shadow_depth": None, "background_opacity": None})
        assert st2.outline_width >= 0 and st2.background_opacity > 0

    def test_extensions_constants(self):
        assert SUPPORTED_AUDIO_EXTENSIONS == frozenset({".mp3", ".wav", ".m4a", ".aac", ".flac", ".mp4"})
        assert ".png" in SUPPORTED_BG_IMAGE_EXTENSIONS and ".webp" in SUPPORTED_BG_IMAGE_EXTENSIONS
        assert ".mp4" in SUPPORTED_BG_VIDEO_EXTENSIONS and ".webm" in SUPPORTED_BG_VIDEO_EXTENSIONS

    def test_default_mode_and_m1_m6_untouched_defaults(self):
        from soctra.video import render_video, VALID_SCENE_TYPES, SceneSpec

        sig = inspect.signature(render_video)
        assert sig.parameters["theme_mode"].default == "default"
        assert "voice_studio_config" in sig.parameters
        assert "voice_studio_caption" in VALID_SCENE_TYPES

        # existing motion rules still enforced for default mode
        bad_scenes = [SceneSpec(type="diagram", title="Not a hook", start=0.0, end=2.0, steps=["A", "B"])]
        with pytest.raises(MotionRuleError):
            validate_motion_rules(bad_scenes, 5.0, motion_profile="default")

        # voice_studio_caption scene type is allowed and passes motion validation under voice_studio profile
        m8_scenes = [SceneSpec(type="voice_studio_caption", title="Voice Studio", start=0.0, end=10.0)]
        assert validate_motion_rules(m8_scenes, 10.0, motion_profile="voice_studio") == []


# ---------------------------------------------------------------------------
# 2. Audio utilities
# ---------------------------------------------------------------------------

class TestAudio:
    def test_validate_audio_errors(self, tmp_path):
        with pytest.raises(SoctraError):
            validate_audio_file(tmp_path / "missing.wav")
        empty = tmp_path / "empty.mp3"
        empty.write_bytes(b"")
        with pytest.raises(SoctraError):
            validate_audio_file(empty)
        bad = tmp_path / "notes.txt"
        bad.write_text("not audio")
        with pytest.raises(SoctraError):
            validate_audio_file(bad)

    def test_probe_and_waveform_peaks(self, tmp_path):
        wav = make_wav(tmp_path / "tone.wav", duration=2.5, sr=16000)
        meta = probe_audio_metadata(wav)
        assert meta["duration"] == pytest.approx(2.5, abs=0.05)
        assert meta["sample_rate"] == 16000
        assert meta["channels"] == 1
        assert meta["size_bytes"] > 0

        peaks = extract_waveform_peaks(wav, num_bars=80)
        assert len(peaks) == 80
        assert all(0.0 <= p <= 1.0 for p in peaks)
        assert max(peaks) > 0.2

    def test_corrupted_audio_raises(self, tmp_path):
        bad = tmp_path / "corrupt.mp3"
        bad.write_bytes(b"not an mp3 at all" * 20)
        with pytest.raises(SoctraError):
            probe_audio_metadata(bad)

    def test_prepare_stt_wav_preserves_original_and_cleans(self, tmp_path):
        src = make_wav(tmp_path / "orig.wav", duration=1.2, sr=44100)
        before = sha256_file(src)
        dst = tmp_path / "out" / "stt.wav"
        out = prepare_stt_wav(src, dst)
        assert out.exists()
        meta = probe_audio_metadata(dst)
        assert meta["sample_rate"] == 16000
        assert meta["channels"] == 1
        # Original untouched
        assert sha256_file(src) == before


# ---------------------------------------------------------------------------
# 3. Captions logic & ASS generation
# ---------------------------------------------------------------------------

class TestCaptions:
    def test_group_words_splits(self):
        words = [
            AlignedWord("One", 0.0, 0.2),
            AlignedWord("two.", 0.2, 0.4),  # sentence end
            AlignedWord("three", 0.5, 0.7),
            AlignedWord("four", 2.0, 2.2),  # pause > 0.75s
            AlignedWord("five", 2.25, 2.45),
            AlignedWord("six", 2.5, 2.7),
        ]
        segs = group_words_into_segments(words, max_words=2, max_gap_sec=0.75)
        assert len(segs) == 4
        assert segs[0].text == "One two."
        assert segs[1].text == "three"
        assert segs[2].text == "four five"
        assert segs[3].text == "six"
        assert len({s.id for s in segs}) == len(segs)
        assert all(s.start <= s.end for s in segs)

    def test_group_words_arabic_punctuation(self):
        words = [
            AlignedWord("كيف", 0.0, 0.2),
            AlignedWord("حالك", 0.2, 0.4),
            AlignedWord("اليوم؟", 0.4, 0.7),
            AlignedWord("هذه", 0.8, 1.0),
            AlignedWord("جملة", 1.0, 1.2),
            AlignedWord("طويلة", 1.2, 1.4),
            AlignedWord("،", 1.4, 1.5),
            AlignedWord("وأكمل", 1.6, 1.8),
        ]
        segs = group_words_into_segments(words, max_words=5)
        texts = [s.text for s in segs]
        assert any("اليوم؟" in t for t in texts)
        assert len(segs) >= 2

    def test_split_merge_update_regroup(self):
        words = sample_words()
        segs = group_words_into_segments(words, max_words=3)
        total_words = sum(len(s.words) for s in segs)

        # Split at midpoint
        target = segs[0]
        split_res = split_segment(segs, target.id, 999)  # out-of-range -> midpoint
        assert len(split_res) == len(segs) + 1
        assert sum(len(s.words) for s in split_res) == total_words
        assert len({s.id for s in split_res}) == len(split_res)

        # Split at specific word index on a segment with >=3 words (e.g. ["This", "is", "Soctra"])
        long_target = next(s for s in segs if len(s.words) >= 3)
        s2 = split_segment(segs, long_target.id, 2)
        first_half = next(s for s in s2 if s.words[0].text == long_target.words[0].text)
        assert len(first_half.words) == 2

        # Merge
        m_res = merge_segments(segs, segs[0].id)
        assert len(m_res) == len(segs) - 1
        assert m_res[0].start == segs[0].start
        assert m_res[0].end == segs[1].end
        assert m_res[0].text == f"{segs[0].text} {segs[1].text}"

        # Merge last segment is a no-op count-wise
        last_m = merge_segments(segs, segs[-1].id)
        assert len(last_m) == len(segs)

        # Update text redistributes timings within window
        seg_id = segs[0].id
        dur_s, dur_e = segs[0].start, segs[0].end
        u = update_segment_text(segs, seg_id, "one two three four")
        target_u = next(s for s in u if s.id == seg_id)
        assert target_u.text == "one two three four"
        assert len(target_u.words) == 4
        assert target_u.words[0].start == pytest.approx(dur_s)
        assert target_u.words[-1].end == pytest.approx(dur_e)

        # Update single word clamping start<=end
        uw = update_word(u, seg_id, 1, text="UPDATED", start=10.0, end=2.0)
        seg_uw = next(s for s in uw if s.id == seg_id)
        w1 = seg_uw.words[1]
        assert w1.text == "UPDATED"
        assert w1.end >= w1.start

        # Regroup
        rg = regroup_project_segments(words, 2)
        assert all(len(s.words) <= 2 for s in rg)
        assert sum(len(s.words) for s in rg) == len(words)

    def test_build_mode8_ass_styles_and_rtl(self, tmp_path):
        segs = [
            CaptionSegment(
                id="s1",
                start=0.0,
                end=1.5,
                text="مرحبا بالعالم",
                words=[AlignedWord("مرحبا", 0.0, 0.7), AlignedWord("بالعالم", 0.7, 1.5)],
            )
        ]
        ass = tmp_path / "cap.ass"
        style = CaptionStyle(
            preset="bold_tiktok",
            text_color="#FACC15",
            highlight_color="#3B82F6",
            outline_color="#111318",
            position="top",
            background_enabled=True,
            background_color="#111318",
            background_opacity=0.5,
            animation="karaoke",
        )
        build_mode8_ass(segs, style, ass, rtl=True)
        content = ass.read_text(encoding="utf-8")
        assert "PlayResX: 1080" in content
        assert "PlayResY: 1920" in content
        assert "&H0015CCFA" in content  # #FACC15 -> BGR 15 CC FA
        assert "BorderStyle,Outline,Shadow" in content
        # BorderStyle=3 for box
        assert ",3,4,2,8,72,72,220,1" in content
        assert r"\kf" not in content  # RTL karaoke sweeps progressively via per-word windows, never \kf
        assert "Style: Karaoke," in content and ",Default,," in content
        assert "\u202B" in content and "\u202C" in content
        assert "Cairo" in content

        # Highlight + bottom
        style2 = CaptionStyle(animation="highlight", background_enabled=False, position="bottom", preset="bold_tiktok")
        build_mode8_ass(segs, style2, ass, rtl=False)
        c2 = ass.read_text(encoding="utf-8")
        assert "Style: Highlight," in c2
        assert r"\1c&H" in c2
        assert r"\rHighlight" not in c2 and r"\rDefault" not in c2
        assert ",1,4,2,2,72,72,260,1" in c2

        # Pop / bounce / fade / none / center
        for anim, marker in [("pop", r"\t(0,90,"), ("bounce", r"\fscx120\fscy85"), ("fade", r"\fad("), ("none", None)]:
            st = CaptionStyle(animation=anim, position="center")
            build_mode8_ass(segs, st, ass, rtl=False)
            txt = ass.read_text(encoding="utf-8")
            assert ",5,72,72,0,1" in txt
            if marker:
                assert marker in txt


    def test_ass_rtl_inline_color_no_style_reset(self, tmp_path):
        segs = [
            CaptionSegment(
                id="s1",
                start=0.0,
                end=1.5,
                text="مرحبا بالعالم كيف",
                words=[
                    AlignedWord("مرحبا", 0.0, 0.5),
                    AlignedWord("بالعالم", 0.5, 1.0),
                    AlignedWord("كيف", 1.0, 1.5),
                ],
            )
        ]
        ass = tmp_path / "rtl_inline.ass"
        for anim in ("highlight", "pop", "bounce"):
            style = CaptionStyle(animation=anim, text_color="#FFFFFF", highlight_color="#3B82F6")
            build_mode8_ass(segs, style, ass, rtl=True)
            content = ass.read_text(encoding="utf-8")
            assert r"\rHighlight" not in content
            assert r"\rDefault" not in content
            assert r"\1c&H" in content
            assert r"\1c&HF6823B&" in content  # highlight #3B82F6 -> inline BGR &HF6823B&
            assert r"\1c&HFFFFFF&" in content  # base reset back to text_color
            dialogues = [ln for ln in content.splitlines() if ln.startswith("Dialogue:")]
            assert dialogues
            for ln in dialogues:
                payload = ln.split(",", 9)[9]
                assert "\u202B" in payload and "\u202C" in payload and payload.endswith("\u202C")
                assert "\u200E \u200E" in payload
            if anim == "highlight":
                assert r"{\1c&HF6823B&}" in content and r"{\1c&HFFFFFF&}" in content
            elif anim == "pop":
                assert r"\fscx112\fscy112\t(0,90,\fscx100\fscy100)" in content
            elif anim == "bounce":
                assert r"\fscx120\fscy85\t(0,60,\fscx94\fscy110)\t(60,140,\fscx100\fscy100)" in content


    def test_rtl_visual_tokens_mixed_ordering(self):
        from soctra.voice_studio.captions import _rtl_visual_tokens

        # Pure Arabic: logical order reversed into visual LTR order
        pure = _rtl_visual_tokens([(0, "مرحبا"), (1, "بالعالم")])
        assert pure == [(1, "بالعالم", "rtl"), (0, "مرحبا", "rtl")]

        # Arabic + English at end: English LTR group sits leftmost in visual order
        end_en = _rtl_visual_tokens([(0, "مرحبا"), (1, "كيف"), (2, "Hello")])
        assert end_en == [(2, "Hello", "ltr"), (1, "كيف", "rtl"), (0, "مرحبا", "rtl")]

        # Arabic + English in middle: English group order preserved, Arabic groups reversed
        mid_en = _rtl_visual_tokens([(0, "مرحبا"), (1, "Hello"), (2, "world"), (3, "كيف")])
        assert mid_en == [
            (3, "كيف", "rtl"),
            (1, "Hello", "ltr"),
            (2, "world", "ltr"),
            (0, "مرحبا", "rtl"),
        ]

        # Neutral punctuation inherits previous direction
        punct = _rtl_visual_tokens([(0, "مرحبا"), (1, "!")])
        assert punct == [(1, "!", "rtl"), (0, "مرحبا", "rtl")]

    def test_ass_rtl_tag_run_visual_order_and_progressive_karaoke(self, tmp_path):
        from soctra.voice_studio.captions import _pack_logical_lines

        segs = [
            CaptionSegment(
                id="s1",
                start=0.0,
                end=1.5,
                text="واحد اثنين ثلاثة",
                words=[
                    AlignedWord("واحد", 0.0, 0.5),
                    AlignedWord("اثنين", 0.5, 1.0),
                    AlignedWord("ثلاثة", 1.0, 1.5),
                ],
            )
        ]
        ass = tmp_path / "rtl_visual.ass"
        for anim in ("highlight", "karaoke", "pop", "bounce"):
            style = CaptionStyle(animation=anim, text_color="#FFFFFF", highlight_color="#3B82F6")
            build_mode8_ass(segs, style, ass, rtl=True)
            content = ass.read_text(encoding="utf-8")
            assert "\u200E \u200E" in content
            assert "\u202B" in content and "\u202C" in content
            assert r"\1c&H" in content
            assert r"\rHighlight" not in content and r"\rDefault" not in content
            assert r"\kf" not in content

            dialogues = [ln for ln in content.splitlines() if ln.startswith("Dialogue:")]
            assert len(dialogues) == 3
            for i, ln in enumerate(dialogues):
                assert ",Default,," in ln
                payload = ln.split(",", 9)[9]
                chunks = payload.split("\u200E \u200E")
                # Visual LTR layout: leftmost chunk is logical-last word, rightmost is logical-first
                assert len(chunks) == 3
                assert "ثلاثة" in chunks[0] and "اثنين" in chunks[1] and "واحد" in chunks[2]
                if anim == "karaoke":
                    # Right-to-left progressive sweep: rightmost i+1 words highlighted
                    assert ln.count("&HF6823B&") == i + 1
                    assert ln.count("&HFFFFFF&") == 2 - i
                    for j, ch in enumerate(chunks):
                        assert ("&HF6823B&" in ch) == (j >= 2 - i)
                else:
                    assert ln.count("&HF6823B&") == 1
                    assert ln.count("&HFFFFFF&") == 2
            if anim == "highlight":
                assert r"{\1c&HF6823B&}" in content and r"{\1c&HFFFFFF&}" in content
            elif anim == "pop":
                assert r"\fscx112\fscy112\t(0,90,\fscx100\fscy100)" in content
            elif anim == "bounce":
                assert r"\fscx120\fscy85\t(0,60,\fscx94\fscy110)\t(60,140,\fscx100\fscy100)" in content

        # Mixed Arabic + English: English token is not wrapped in RLE, Arabic is
        mixed = [
            CaptionSegment(
                id="m1",
                start=0.0,
                end=1.0,
                text="مرحبا Hello",
                words=[AlignedWord("مرحبا", 0.0, 0.5), AlignedWord("Hello", 0.5, 1.0)],
            )
        ]
        build_mode8_ass(mixed, CaptionStyle(animation="highlight"), ass, rtl=True)
        mtxt = ass.read_text(encoding="utf-8")
        assert "\u202Bمرحبا\u202C" in mtxt
        assert "\u202BHello\u202C" not in mtxt
        first_payload = next(ln for ln in mtxt.splitlines() if ln.startswith("Dialogue:")).split(",", 9)[9]
        first_chunks = first_payload.split("\u200E \u200E")
        assert "Hello" in first_chunks[0] and "مرحبا" in first_chunks[1]

        # Long RTL captions are pre-wrapped in logical order with \N (never bottom-to-top auto-wrap)
        long_words = [AlignedWord(f"كلمة{i}طويلة", i * 0.2, i * 0.2 + 0.2) for i in range(12)]
        long_seg = [CaptionSegment(id="L", start=0.0, end=2.4, text=" ".join(w.text for w in long_words), words=long_words)]
        build_mode8_ass(long_seg, CaptionStyle(animation="highlight", font_size=120), ass, rtl=True)
        ltxt = ass.read_text(encoding="utf-8")
        l_dialogues = [ln for ln in ltxt.splitlines() if ln.startswith("Dialogue:")]
        assert len(l_dialogues) == len(long_words)
        assert any(r"\N" in ln.split(",", 9)[9] for ln in l_dialogues)
        assert all(ln.count("&H") >= 2 for ln in l_dialogues)
        # _pack_logical_lines preserves original indices across wrapped lines
        packed = _pack_logical_lines([(w, w.text) for w in long_words], 14)
        flat_indices = [idx for line in packed for idx, _ in line]
        assert flat_indices == list(range(len(long_words)))
        assert all(sum(len(t) for _, t in line) + max(0, len(line) - 1) <= 14 or len(line) == 1 for line in packed)

        # Explicit direction overrides auto detection and rtl flag
        build_mode8_ass(segs, CaptionStyle(animation="highlight", direction="ltr"), ass, rtl=True)
        assert "\u200E \u200E" not in ass.read_text(encoding="utf-8")
        en_segs = [CaptionSegment(id="e1", start=0.0, end=1.0, text="hello world", words=[AlignedWord("hello", 0, 0.5), AlignedWord("world", 0.5, 1.0)])]
        build_mode8_ass(en_segs, CaptionStyle(animation="highlight", direction="rtl"), ass, rtl=False)
        assert "\u200E \u200E" in ass.read_text(encoding="utf-8")


# ---------------------------------------------------------------------------
# 4. Transcription & alignment (mocked STT)
# ---------------------------------------------------------------------------

class _FakeInfo:
    def __init__(self, language: str):
        self.language = language


class _FakeFWModel:
    def __init__(self, segments, lang="en"):
        self._segments = segments
        self._lang = lang

    def transcribe(self, audio_data, language=None, vad_filter=True, word_timestamps=True):
        assert isinstance(audio_data, np.ndarray)
        assert audio_data.dtype == np.float32
        assert word_timestamps is True
        return list(self._segments), _FakeInfo(self._lang)


def _fake_fw_segments(words_by_seg, lang_texts):
    segs = []
    for words, text in zip(words_by_seg, lang_texts):
        w_objs = [
            SimpleNamespace(word=w[0], start=w[1], end=w[2], probability=0.9)
            for w in words
        ]
        s = SimpleNamespace(start=w_objs[0].start, end=w_objs[-1].end, text=text, words=w_objs)
        segs.append(s)
    return segs


class TestTranscribeAlign:
    def test_rtl_detection(self):
        assert is_rtl_text("مرحبا بالعالم")
        assert is_rtl_text("hello مرحبا world")
        assert not is_rtl_text("Hello world")
        assert is_rtl_language("ar") and is_rtl_language("he") and is_rtl_language("fa") and is_rtl_language("ur")
        assert is_rtl_language("ar-MA") and is_rtl_language("ar_MA")
        assert not is_rtl_language("en") and not is_rtl_language(None)

    def test_normalize_whisper_language_and_ar_ma_transcribe(self, tmp_path, monkeypatch):
        norm = ta_module._normalize_whisper_language
        assert norm("ar-MA") == "ar"
        assert norm("ar_MA") == "ar"
        assert norm("en-US") == "en"
        assert norm("auto") is None
        assert norm("AUTO") is None
        assert norm(None) is None
        assert norm("") is None

        wav = make_wav(tmp_path / "darija.wav", duration=1.5)
        captured: dict = {}

        class _RecordingModel:
            def transcribe(self, audio_data, language=None, vad_filter=True, word_timestamps=True):
                captured["language"] = language
                segs = _fake_fw_segments(
                    [[("مرحبا", 0.0, 0.4), ("بالعالم", 0.4, 0.8)]],
                    ["مرحبا بالعالم"],
                )
                return list(segs), _FakeInfo("ar")

        monkeypatch.setattr(ta_module, "_get_whisper_model", lambda ms, dev, ct: _RecordingModel())
        res = transcribe_and_align(wav, temp_dir=tmp_path / "tmp_arma", language="ar-MA", use_whisperx=False)
        assert captured["language"] == "ar"
        assert res["rtl"] is True
        assert res["detected_language"] == "ar"

        # Re-align also normalizes region codes for WhisperX load_align_model
        wx_codes: list[str] = []
        fake_wx = SimpleNamespace(
            load_align_model=lambda language_code, device: (wx_codes.append(language_code) or (object(), {})),
        )
        monkeypatch.setitem(sys.modules, "whisperx", fake_wx)
        realign_edited_segments(
            wav,
            [CaptionSegment(id="s1", start=0.0, end=0.8, text="مرحبا بالعالم", words=[])],
            temp_dir=tmp_path / "tmp_ra",
            language="ar-MA",
            use_whisperx=True,
        )
        assert wx_codes == ["ar"]

    def test_runtime_capabilities_keys(self):
        caps = get_runtime_capabilities()
        for k in ["device", "cuda_available", "ffmpeg", "ffprobe", "faster_whisper", "whisperx", "remotion", "recommended_model", "cached_models"]:
            assert k in caps
        assert caps["device"] in {"cpu", "cuda"}
        assert caps["recommended_model"] in {"small", "medium"}

    def test_transcribe_fallback_to_faster_whisper_and_cleanup(self, tmp_path, monkeypatch):
        wav = make_wav(tmp_path / "voice.wav", duration=1.8)
        words_by_seg = [
            [("Hello", 0.0, 0.3), ("world", 0.3, 0.7)],
            [("Again", 0.9, 1.2), ("now", 1.2, 1.5)],
        ]
        fake_model = _FakeFWModel(_fake_fw_segments(words_by_seg, ["Hello world", "Again now"]), lang="en")
        monkeypatch.setattr(ta_module, "_get_whisper_model", lambda ms, dev, ct: fake_model)
        # Hide whisperx so fallback path is exercised deterministically
        import builtins
        real_import = builtins.__import__

        def fake_import(name, *args, **kwargs):
            if name == "whisperx":
                raise ImportError("No module named 'whisperx'")
            return real_import(name, *args, **kwargs)

        monkeypatch.setattr(builtins, "__import__", fake_import)

        stages: list[str] = []

        def on_stage(stage, msg):
            stages.append(stage)

        res = transcribe_and_align(
            wav,
            temp_dir=tmp_path / "tmp",
            language="auto",
            model_size="small",
            vad_filter=True,
            use_whisperx=True,
            on_stage=on_stage,
        )
        assert res["alignment_engine"] == "faster-whisper"
        assert res["alignment_warning"] and "WhisperX" in res["alignment_warning"]
        assert res["detected_language"] == "en"
        assert res["rtl"] is False
        assert len(res["words"]) == 4
        assert stages == ["loading_audio", "transcribing", "aligning_words", "preparing_captions", "ready"]
        # temp dir cleaned of stt wavs
        tmp_files = list((tmp_path / "tmp").glob("stt_*.wav"))
        assert tmp_files == []

    def test_transcribe_arabic_rtl_and_whisperx_mock(self, tmp_path, monkeypatch):
        wav = make_wav(tmp_path / "ar.wav", duration=2.0)
        words_by_seg = [
            [("مرحبا", 0.0, 0.4), ("بالعالم", 0.4, 0.8)],
        ]
        fake_model = _FakeFWModel(_fake_fw_segments(words_by_seg, ["مرحبا بالعالم"]), lang="ar")
        monkeypatch.setattr(ta_module, "_get_whisper_model", lambda ms, dev, ct: fake_model)

        # Mock whisperx module
        fake_wx = SimpleNamespace(
            load_align_model=lambda language_code, device: (object(), {"language": language_code}),
            align=lambda segs, model, meta, audio, dev, return_char_alignments=False: {
                "segments": [
                    {
                        "words": [
                            {"word": "مرحبا", "start": 0.02, "end": 0.42, "score": 0.95},
                            {"word": "بالعالم", "start": 0.43, "end": 0.82, "score": 0.96},
                        ]
                    }
                ]
            },
        )
        monkeypatch.setitem(sys.modules, "whisperx", fake_wx)

        res = transcribe_and_align(wav, temp_dir=tmp_path / "tmp2", language="ar", use_whisperx=True)
        assert res["alignment_engine"] == "whisperx"
        assert res["alignment_warning"] is None
        assert res["rtl"] is True
        assert res["detected_language"] == "ar"
        assert res["words"][0].text == "مرحبا"

    def test_no_speech_raises(self, tmp_path, monkeypatch):
        wav = make_wav(tmp_path / "silent.wav", duration=0.5)
        fake_model = _FakeFWModel([], lang="en")
        monkeypatch.setattr(ta_module, "_get_whisper_model", lambda ms, dev, ct: fake_model)
        with pytest.raises(NoSpeechError):
            transcribe_and_align(wav, temp_dir=tmp_path / "tmp3", use_whisperx=False)
        # temp wav cleaned even on failure
        assert list((tmp_path / "tmp3").glob("stt_*.wav")) == []

    def test_realign_edited_segments_fallback(self, tmp_path):
        wav = make_wav(tmp_path / "orig.wav", duration=3.0)
        segs = [
            CaptionSegment(id="s1", start=0.0, end=1.2, text="hello edited world", words=[]),
            CaptionSegment(id="s2", start=1.5, end=2.8, text="مرحبا بك", words=[]),
        ]
        out, engine, warning = realign_edited_segments(wav, segs, temp_dir=tmp_path / "tmp4", language="ar", use_whisperx=False)
        assert engine == "proportional"
        assert len(out) == 2
        assert out[0].text == "hello edited world"
        assert len(out[0].words) == 3
        assert out[1].words[0].start >= out[0].words[-1].end - 1e-6
        for s in out:
            assert s.start <= s.end
            for w in s.words:
                assert w.start <= w.end
        assert list((tmp_path / "tmp4").glob("realign_*.wav")) == []


# ---------------------------------------------------------------------------
# 5. Background & FFmpeg rendering
# ---------------------------------------------------------------------------

class TestRender:
    @pytest.mark.parametrize("kind", ["solid", "gradient", "soctra_theme"])
    def test_generate_background_images(self, tmp_path, kind):
        bg = BackgroundSpec(kind=kind, soctra_theme="paper_grid")
        out = tmp_path / f"{kind}.png"
        res = generate_background_image(bg, out)
        assert res.exists()
        with Image.open(res) as im:
            assert im.size == (1080, 1920)

    def test_generate_all_soctra_themes(self, tmp_path):
        for theme in ["paper_grid", "dark_navy_grid", "dark_ide", "editorial_desk"]:
            out = tmp_path / f"{theme}.png"
            generate_background_image(BackgroundSpec(kind="soctra_theme", soctra_theme=theme), out)
            with Image.open(out) as im:
                assert im.size == (1080, 1920)
                arr = np.asarray(im)
                # not flat blank
                assert float(arr.std()) > 0.5

    def test_dark_navy_grid_smooth_radial_glow(self, tmp_path):
        out = tmp_path / "navy_glow.png"
        generate_background_image(BackgroundSpec(kind="soctra_theme", soctra_theme="dark_navy_grid"), out)
        with Image.open(out) as im:
            arr = np.asarray(im.convert("RGB"), dtype=np.int32)
        h, w, _ = arr.shape
        blue = arr[..., 2]
        # Top-center glow region is noticeably bluer/brighter than far bottom corner
        top_b = int(blue[int(h * 0.28), w // 2])
        corner_b = int(blue[h - 12, 12])
        assert top_b > corner_b + 15
        assert int(arr[int(h * 0.28), w // 2, 2]) > int(arr[int(h * 0.28), w // 2, 0]) + 30

        # Smooth falloff along column x = w//2 (not a grid line): no hard step between non-grid rows.
        # Old hard ellipse top edge sat at y = 0.05*h = 96 (non-grid) causing a large 1px jump.
        cx = w // 2
        col = blue[:, cx]
        max_jump = 0
        for y in range(20, int(h * 0.5)):
            if y % 72 in (0, 1, 71):
                continue
            if (y + 1) % 72 in (0, 1):
                continue
            max_jump = max(max_jump, abs(int(col[y + 1]) - int(col[y])))
        assert max_jump <= 2

    def test_render_engine_validation(self, tmp_path):
        proj = VoiceStudioProject(
            project_id="abcdef123456",
            audio=AudioMetadata(filename="a.wav", path=str(tmp_path / "a.wav"), duration=1.0),
        )
        with pytest.raises(SoctraError):
            render_voice_studio_video(proj, tmp_path / "out.mp4", engine="warp_drive")

    @pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg not available")
    def test_ffmpeg_render_real_mp4_and_preserves_audio(self, tmp_path):
        audio = make_wav(tmp_path / "my_voice.wav", duration=2.0, sr=48000, freq=330.0)
        orig_hash = sha256_file(audio)

        proj = VoiceStudioProject(
            project_id="abcdef123456",
            audio=AudioMetadata(filename="my_voice.wav", path=str(audio), duration=2.0, size_bytes=audio.stat().st_size),
            segments=[
                CaptionSegment(id="s1", start=0.0, end=1.0, text="Hello Soctra", words=[AlignedWord("Hello", 0.0, 0.5), AlignedWord("Soctra", 0.5, 1.0)]),
                CaptionSegment(id="s2", start=1.0, end=1.9, text="مرحبا بالعالم", words=[AlignedWord("مرحبا", 1.0, 1.4), AlignedWord("بالعالم", 1.4, 1.9)]),
            ],
            style=CaptionStyle.from_preset("bold_tiktok"),
            background=BackgroundSpec(kind="gradient", gradient_from="#0F172A", gradient_to="#1E3A8A"),
            rtl=False,
        )
        out = tmp_path / "out" / "result.mp4"
        stages: list[str] = []

        def on_stage(stage, msg):
            stages.append(stage)

        res = render_voice_studio_ffmpeg(proj, out, fps=30, on_stage=on_stage)
        assert res.exists() and res.stat().st_size > 1000
        assert stages[0] == "preparing_render"
        assert "rendering_video" in stages and "encoding_mp4" in stages

        # No leftover temp junk
        tmp_render_dir = out.parent / ".tmp_voice_studio"
        assert not tmp_render_dir.exists() or not list(tmp_render_dir.iterdir())

        # Original audio untouched
        assert sha256_file(audio) == orig_hash

        # Verify streams via ffprobe if available
        if shutil.which("ffprobe"):
            p = subprocess.run(
                [shutil.which("ffprobe"), "-v", "error", "-show_streams", "-of", "json", str(out)],
                capture_output=True,
                text=True,
                check=True,
            )
            data = json.loads(p.stdout)
            codecs = {s["codec_type"]: s["codec_name"] for s in data["streams"]}
            assert codecs.get("video") == "h264"
            assert codecs.get("audio") == "aac"
            vstream = next(s for s in data["streams"] if s["codec_type"] == "video")
            assert vstream["width"] == 1080 and vstream["height"] == 1920


# ---------------------------------------------------------------------------
# 6. VoiceStudioManager & Security
# ---------------------------------------------------------------------------

class TestManager:
    def _mgr(self, tmp_path) -> VoiceStudioManager:
        return VoiceStudioManager(
            cache_dir=tmp_path / "cache",
            output_dir=tmp_path / "out",
            temp_dir=tmp_path / "tmp",
        )

    def test_create_and_save_project(self, tmp_path):
        mgr = self._mgr(tmp_path)
        wav = make_wav(tmp_path / "src.wav", duration=1.5)
        raw = wav.read_bytes()
        proj = mgr.create_project_from_upload("../evil name.wav", raw)
        assert jobs_module._safe_id(proj.project_id) == proj.project_id
        # Original file preserved byte-for-byte
        saved_audio = Path(proj.audio.path)
        assert saved_audio.parent == mgr.root_dir / proj.project_id
        assert saved_audio.read_bytes() == raw
        # No temp wave wav left
        assert list((tmp_path / "tmp").glob("wave_*.wav")) == []
        assert len(proj.audio.waveform_peaks) == 120

        # load from disk
        loaded = mgr.get_project(proj.project_id)
        assert loaded.project_id == proj.project_id
        assert len(mgr.list_projects()) == 1

        # set background media
        p2 = mgr.set_background_media(proj.project_id, "bg.png", b"\x89PNG\r\n\x1a\nfakepng")
        assert p2.background.kind == "image"
        assert Path(p2.background.media_path).name == "bg.png"
        with pytest.raises(SoctraError):
            mgr.set_background_media(proj.project_id, "bg.exe", b"binary")

        # save edits keeps words synced
        segs = [CaptionSegment(id="s1", start=0.0, end=0.5, text="hi there", words=[AlignedWord("hi", 0, 0.2), AlignedWord("there", 0.2, 0.5)])]
        p3 = mgr.save_project_edits(proj.project_id, segments=[s.to_dict() for s in segs], style={"preset": "classic"})
        assert p3.style.preset == "classic"
        assert [w.text for w in p3.words] == ["hi", "there"]

    def test_rejects_invalid_uploads_and_ids(self, tmp_path):
        mgr = self._mgr(tmp_path)
        with pytest.raises(SoctraError):
            mgr.create_project_from_upload("empty.wav", b"")
        with pytest.raises(SoctraError):
            mgr.create_project_from_upload("bad.txt", b"hello")
        for bad_id in ["../../etc/passwd", "..%2f..", "abc", "ABCDEF12", "a" * 40, "1234567g"]:
            with pytest.raises(SoctraError):
                mgr.get_project(bad_id)
            with pytest.raises(SoctraError):
                mgr.get_job(bad_id)

    def test_background_jobs_flow(self, tmp_path, monkeypatch):
        mgr = self._mgr(tmp_path)
        wav = make_wav(tmp_path / "voice.wav", duration=1.0)
        proj = mgr.create_project_from_upload("voice.wav", wav.read_bytes())

        fake_words = [AlignedWord("Hello", 0.0, 0.4), AlignedWord("world", 0.45, 0.9)]
        fake_segs = group_words_into_segments(fake_words, max_words=5)

        def fake_ta(audio_path, **kwargs):
            on_stage = kwargs.get("on_stage")
            for st in ["loading_audio", "transcribing", "aligning_words", "preparing_captions", "ready"]:
                if on_stage:
                    on_stage(st, st)
            return {
                "segments": fake_segs,
                "words": fake_words,
                "detected_language": "en",
                "rtl": False,
                "alignment_engine": "faster-whisper",
                "alignment_warning": None,
            }

        monkeypatch.setattr(jobs_module, "transcribe_and_align", fake_ta)

        job = mgr.start_transcribe_job(proj.project_id, language="en", model_size="base", vad_filter=True)
        deadline = time.time() + 5
        while time.time() < deadline:
            st = mgr.get_job(job.job_id)
            if st.done:
                break
            time.sleep(0.05)
        st = mgr.get_job(job.job_id)
        assert st.done is True and st.error is None
        assert st.stage == "ready"
        updated = mgr.get_project(proj.project_id)
        assert len(updated.segments) == 1 and updated.words[0].text == "Hello"

        # realign (proportional, no whisperx)
        realigned = mgr.realign_project(proj.project_id, use_whisperx=False)
        assert len(realigned.segments[0].words) == 2

        # export job with fake renderer
        def fake_render(project, output_path, *, engine="ffmpeg", fps=30, on_stage=None):
            for stg in ["preparing_render", "rendering_video", "encoding_mp4"]:
                if on_stage:
                    on_stage(stg, stg)
            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            Path(output_path).write_bytes(b"\x00" * 2048)
            return Path(output_path)

        monkeypatch.setattr(jobs_module, "render_voice_studio_video", fake_render)
        ejob = mgr.start_export_job(proj.project_id, engine="ffmpeg", fps=30)
        deadline = time.time() + 5
        while time.time() < deadline:
            st = mgr.get_job(ejob.job_id)
            if st.done:
                break
            time.sleep(0.05)
        st = mgr.get_job(ejob.job_id)
        assert st.done and st.error is None and st.stage == "done"
        assert st.result_path and Path(st.result_path).exists()
        assert mgr.get_project(proj.project_id).output_video_path == st.result_path


# ---------------------------------------------------------------------------
# 7. HTTP API Server tests (ephemeral port)
# ---------------------------------------------------------------------------

@pytest.fixture()
def http_server(tmp_path, monkeypatch):
    mgr = VoiceStudioManager(
        cache_dir=tmp_path / "cache",
        output_dir=tmp_path / "out",
        temp_dir=tmp_path / "tmp",
    )
    ui_dir = Path(__file__).resolve().parent.parent / "soctra" / "studio_ui"
    server = ThreadingHTTPServer(("127.0.0.1", 0), StudioRequestHandler)
    server.manager = mgr  # type: ignore[attr-defined]
    server.ui_dir = ui_dir  # type: ignore[attr-defined]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    port = server.server_address[1]
    yield server, port, mgr
    server.shutdown()
    server.server_close()
    thread.join(timeout=3)


def _http(port: int, method: str, path: str, body: bytes | None = None, headers: dict | None = None):
    req = urllib.request.Request(f"http://127.0.0.1:{port}{path}", data=body, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, dict(resp.headers), resp.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


class TestHTTPServer:
    def test_static_and_capabilities(self, http_server):
        _, port, _ = http_server
        code, hdrs, body = _http(port, "GET", "/")
        assert code == 200
        assert b"Voice Studio" in body and b"Mode 8" in body
        code, _, _ = _http(port, "GET", "/assets/styles.css")
        assert code == 200
        code, _, _ = _http(port, "GET", "/assets/app.js")
        assert code == 200
        # traversal attempts rejected
        for p in ["/assets/..%2F..%2Fpyproject.toml", "/assets/..%2Fmodels.py", "/assets/secret.txt"]:
            code, _, _ = _http(port, "GET", p)
            assert code == 404

        code, _, body = _http(port, "GET", "/api/capabilities")
        assert code == 200
        data = json.loads(body)
        assert "capabilities" in data and "caption_presets" in data and "modes_catalog" in data
        assert len(data["caption_presets"]) == 6

    def test_upload_audio_range_and_multipart(self, http_server, tmp_path):
        _, port, mgr = http_server
        wav = make_wav(tmp_path / f"test_upload_{int(time.time()*1000)}.wav", duration=1.0)
        raw = wav.read_bytes()

        # raw binary upload
        code, _, body = _http(
            port,
            "POST",
            "/api/projects/upload",
            body=raw,
            headers={"X-Filename": urllib.parse.quote("my voice.wav"), "Content-Type": "audio/wav"},
        )
        assert code == 200, body
        proj = json.loads(body)["project"]
        pid = proj["project_id"]
        assert proj["audio"]["filename"] == "my voice.wav"

        # Audio Range request
        code, hdrs, chunk = _http(port, "GET", f"/api/projects/{pid}/audio", headers={"Range": "bytes=0-99"})
        assert code == 206
        assert hdrs.get("Content-Range", "").startswith("bytes 0-99/")
        assert len(chunk) == 100

        # multipart upload
        boundary = "----SoctraTestBoundary1234"
        mp_body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="second.wav"\r\n'
            f"Content-Type: audio/wav\r\n\r\n"
        ).encode() + raw + f"\r\n--{boundary}--\r\n".encode()
        code, _, body = _http(
            port,
            "POST",
            "/api/projects/upload",
            body=mp_body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        )
        assert code == 200, body
        proj2 = json.loads(body)["project"]
        assert proj2["audio"]["filename"] == "second.wav"

        # list & fetch
        code, _, body = _http(port, "GET", "/api/projects")
        assert code == 200 and len(json.loads(body)["projects"]) == 2
        code, _, body = _http(port, "GET", f"/api/projects/{pid}")
        assert code == 200

        # invalid IDs / traversal -> rejected cleanly (400/404, never 500)
        for bad_path in ["/api/projects/abcdefzz/audio", "/api/jobs/nothex", "/api/projects/..%2F..%2Fpyproject.toml"]:
            code, _, _ = _http(port, "GET", bad_path)
            assert code in {400, 404, 405}

        # PUT captions & GET nonexistent export
        seg = {"id": "s1", "start": 0, "end": 0.5, "text": "hi", "words": [{"text": "hi", "start": 0, "end": 0.5}]}
        code, _, body = _http(
            port,
            "PUT",
            f"/api/projects/{pid}/captions",
            body=json.dumps({"segments": [seg], "style": {"preset": "karaoke"}}).encode(),
            headers={"Content-Type": "application/json"},
        )
        assert code == 200
        p = json.loads(body)["project"]
        assert p["style"]["preset"] == "karaoke"
        assert p["words"][0]["text"] == "hi"

        code, _, _ = _http(port, "GET", f"/api/projects/{pid}/export.mp4")
        assert code == 404

    def test_http_transcribe_and_export_jobs(self, http_server, monkeypatch, tmp_path):
        _, port, mgr = http_server
        wav_path = make_wav(tmp_path / f"http_job_{int(time.time()*1000)}.wav", duration=1.0)
        raw = wav_path.read_bytes()
        code, _, body = _http(port, "POST", "/api/projects/upload", body=raw, headers={"X-Filename": "v.wav"})
        pid = json.loads(body)["project"]["project_id"]

        # transcribe via HTTP with monkeypatched STT
        fw = [AlignedWord("مرحبا", 0.0, 0.5), AlignedWord("بالعالم", 0.5, 1.0)]
        segs = group_words_into_segments(fw, 5)

        def fake_ta(audio_path, **kwargs):
            if kwargs.get("on_stage"):
                kwargs["on_stage"]("loading_audio", "load")
                kwargs["on_stage"]("ready", "ready")
            return {"segments": segs, "words": fw, "detected_language": "ar", "rtl": True, "alignment_engine": "faster-whisper", "alignment_warning": None}

        monkeypatch.setattr(jobs_module, "transcribe_and_align", fake_ta)

        code, _, body = _http(
            port,
            "POST",
            f"/api/projects/{pid}/transcribe",
            body=json.dumps({"language": "ar", "model_size": "small"}).encode(),
            headers={"Content-Type": "application/json"},
        )
        assert code == 200
        jid = json.loads(body)["job"]["job_id"]

        for _ in range(60):
            code, _, body = _http(port, "GET", f"/api/jobs/{jid}")
            assert code == 200
            job = json.loads(body)["job"]
            assert "percent" not in job and "progress" not in job
            if job["done"]:
                break
            time.sleep(0.05)
        assert job["stage"] == "ready" and job["error"] is None

        code, _, body = _http(port, "GET", f"/api/projects/{pid}")
        proj = json.loads(body)["project"]
        assert proj["rtl"] is True and len(proj["segments"]) == 1

        # realign endpoint
        code, _, body = _http(port, "POST", f"/api/projects/{pid}/realign", body=b"{}", headers={"Content-Type": "application/json"})
        assert code == 200

        # export via HTTP (monkeypatched render)
        def fake_render(project, output_path, **kwargs):
            if kwargs.get("on_stage"):
                kwargs["on_stage"]("preparing_render", "prep")
                kwargs["on_stage"]("encoding_mp4", "enc")
            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            Path(output_path).write_bytes(b"FAKEMP4DATA" * 100)
            return Path(output_path)

        monkeypatch.setattr(jobs_module, "render_voice_studio_video", fake_render)
        code, _, body = _http(
            port,
            "POST",
            f"/api/projects/{pid}/export",
            body=json.dumps({"engine": "ffmpeg", "fps": 30}).encode(),
            headers={"Content-Type": "application/json"},
        )
        assert code == 200
        jid = json.loads(body)["job"]["job_id"]
        for _ in range(60):
            code, _, body = _http(port, "GET", f"/api/jobs/{jid}")
            job = json.loads(body)["job"]
            if job["done"]:
                break
            time.sleep(0.05)
        assert job["stage"] == "done"

        code, hdrs, full = _http(port, "GET", f"/api/projects/{pid}/export.mp4")
        assert code == 200 and len(full) == len(b"FAKEMP4DATA" * 100)
        code, hdrs, part = _http(port, "GET", f"/api/projects/{pid}/export.mp4", headers={"Range": "bytes=0-9"})
        assert code == 206 and part == b"FAKEMP4DAT"

    def test_multipart_parser_unit(self):
        boundary = "XYZBOUND"
        body = (
            b"--XYZBOUND\r\n"
            b'Content-Disposition: form-data; name="title"\r\n\r\n'
            b"My Recording\r\n"
            b"--XYZBOUND\r\n"
            b'Content-Disposition: form-data; name="file"; filename="clip.mp3"\r\n'
            b"Content-Type: audio/mpeg\r\n\r\n"
            b"\x00\xff\x11BINARY\x00"
            b"\r\n--XYZBOUND--\r\n"
        )
        fields, files = _parse_multipart(f"multipart/form-data; boundary={boundary}", body)
        assert fields.get("title") == "My Recording"
        assert "file" in files
        assert files["file"][0] == "clip.mp3"
        assert files["file"][1] == b"\x00\xff\x11BINARY\x00"


# ---------------------------------------------------------------------------
# 8. CLI parsers
# ---------------------------------------------------------------------------

class TestCLI:
    def test_studio_parser_defaults_and_flags(self):
        p = cli_module._build_studio_parser()
        a = p.parse_args([])
        assert a.host == "127.0.0.1" and a.port == 8765 and a.no_browser is False and a.config is None
        a2 = p.parse_args(["--host", "127.0.0.1", "--port", "9900", "--no-browser", "--config", "custom.toml"])
        assert a2.port == 9900 and a2.no_browser is True and str(a2.config) == "custom.toml"

    def test_voice_studio_parser_defaults_and_flags(self):
        p = cli_module._build_voice_studio_parser()
        a = p.parse_args(["voice.mp3"])
        assert str(a.audio_path) == "voice.mp3"
        assert a.language == "auto" and a.model_size == "small" and a.preset == "bold_tiktok"
        assert a.bg_type == "gradient" and a.engine == "ffmpeg" and a.no_vad is False
        a2 = p.parse_args(["v.m4a", "--language", "ar", "--model", "medium", "--preset", "classic", "--bg-type", "soctra_theme", "--engine", "remotion", "--output", "out.mp4", "--no-vad", "--config", "soctra.toml"])
        assert a2.language == "ar" and a2.model_size == "medium" and a2.preset == "classic"
        assert a2.engine == "remotion" and a2.no_vad is True and str(a2.output) == "out.mp4"

    def test_cli_dispatch_studio_and_voice_studio(self, monkeypatch):
        called = {}

        def fake_run_studio(host, port, open_browser, config_path):
            called["studio"] = (host, port, open_browser)
            return None

        monkeypatch.setattr("soctra.studio_server.run_studio_server", fake_run_studio)
        rc = cli_module.main(["studio", "--port", "9123", "--no-browser"])
        assert rc == 0
        assert called["studio"] == ("127.0.0.1", 9123, False)

        # voice-studio with nonexistent file exits 1 cleanly (no stack trace)
        rc2 = cli_module.main(["voice-studio", "definitely_missing_12345.mp3"])
        assert rc2 == 1

    def test_existing_cli_transcribe_behavior_unchanged(self):
        p = cli_module._build_parser()
        args = p.parse_args(["https://youtube.com/watch?v=abc"])
        assert args.targets == ["https://youtube.com/watch?v=abc"]
        assert args.model_size is None
