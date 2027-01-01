from __future__ import annotations

import json
import math
import struct
import wave
from pathlib import Path
from unittest.mock import patch

import pytest

from soctra import (
    ScriptScene,
    align_scenes_to_voice,
    build_video_from_recording,
    load_voice_result,
    voice_result_from_recording,
)
from soctra.captions import classify_caption_keywords
from soctra.cli import main as cli_main
from soctra.models import SoctraConfig, SoctraError, VoiceResult, VoiceSegment, WordTiming
from soctra.video import SceneSpec
from soctra.voice_studio.models import AlignedWord, CaptionSegment


def _write_test_wav(path: Path, duration: float = 4.0, sr: int = 16000) -> Path:
    n_samples = int(round(duration * sr))
    frames = bytearray()
    for i in range(n_samples):
        val = int(12000 * math.sin(2.0 * math.pi * 220.0 * (i / sr)))
        frames.extend(struct.pack("<h", val))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(frames))
    return path


def _fake_transcribe_payload(words: list[AlignedWord], *, detected_language: str = "en", rtl: bool = False) -> dict:
    seg = CaptionSegment(
        id="seg_001",
        start=words[0].start if words else 0.0,
        end=words[-1].end if words else 1.0,
        text=" ".join(w.text for w in words),
        words=words,
    )
    return {
        "segments": [seg],
        "words": words,
        "detected_language": detected_language,
        "rtl": rtl,
        "alignment_engine": "faster-whisper",
        "alignment_warning": "WhisperX is not installed; used faster-whisper word timestamps instead.",
        "full_text": seg.text,
        "model_size": "base",
        "device": "cpu",
        "compute_type": "int8",
    }


def test_voice_result_from_recording_and_load_roundtrip_no_kokoro(tmp_path: Path) -> None:
    wav = _write_test_wav(tmp_path / "memo.wav", duration=4.0)
    words = [
        AlignedWord("Hello", 0.1, 0.5),
        AlignedWord("everyone", 0.5, 1.1),
        AlignedWord("build", 1.2, 1.7),
        AlignedWord("Soctra", 1.8, 2.5),
        AlignedWord("today.", 2.6, 3.4),
    ]
    cfg = SoctraConfig(cache_dir=tmp_path / "cache", output_dir=tmp_path / "out", temp_dir=tmp_path / "tmp")

    with (
        patch("soctra.voice_studio.bridge.transcribe_and_align", return_value=_fake_transcribe_payload(words)) as mock_ta,
        patch("soctra.voice.synthesize_voice", side_effect=AssertionError("Kokoro TTS must never be called")),
    ):
        vr = voice_result_from_recording(
            wav,
            language="en",
            model_size="base",
            output_dir=tmp_path / "out",
            stem="my_memo",
            config=cfg,
        )

    assert mock_ta.call_count == 1
    assert vr.audio_path.resolve() == wav.resolve()
    assert vr.voice == "user_recording"
    assert vr.total_duration == pytest.approx(4.0, abs=0.05)
    assert len(vr.words) == 5
    assert vr.timing_json_path.is_file()

    payload = json.loads(vr.timing_json_path.read_text(encoding="utf-8"))
    assert payload["source"] == "user_recording"
    assert payload["rtl"] is False
    assert payload["alignment_engine"] == "faster-whisper"

    loaded = load_voice_result(vr.timing_json_path)
    assert loaded.audio_path.resolve() == wav.resolve()
    assert loaded.total_duration == pytest.approx(vr.total_duration, abs=0.01)
    assert [w.word for w in loaded.words] == [w.word for w in vr.words]


def test_voice_result_from_recording_ar_ma_and_edited_segments(tmp_path: Path) -> None:
    wav = _write_test_wav(tmp_path / "darija.wav", duration=3.5)
    cfg = SoctraConfig(cache_dir=tmp_path / "cache", output_dir=tmp_path / "out", temp_dir=tmp_path / "tmp")
    edited = [
        CaptionSegment(
            id="s1",
            start=0.2,
            end=3.2,
            text="السلام عليكم اليوم غادي نهضرو على Soctra AI",
            words=[
                AlignedWord("السلام", 0.2, 0.7),
                AlignedWord("عليكم", 0.7, 1.2),
                AlignedWord("اليوم", 1.2, 1.6),
                AlignedWord("غادي", 1.6, 2.0),
                AlignedWord("نهضرو", 2.0, 2.4),
                AlignedWord("على", 2.4, 2.7),
                AlignedWord("Soctra", 2.7, 3.0),
                AlignedWord("AI", 3.0, 3.2),
            ],
        )
    ]

    with patch("soctra.voice_studio.bridge.transcribe_and_align", side_effect=AssertionError("Should skip ASR when edited_segments provided")):
        vr = voice_result_from_recording(
            wav,
            language="ar-MA",
            output_dir=tmp_path / "out",
            stem="darija_fixed",
            config=cfg,
            edited_segments=edited,
        )

    data = json.loads(vr.timing_json_path.read_text(encoding="utf-8"))
    assert data["rtl"] is True
    assert data["language"] == "ar-MA"
    assert data["alignment_engine"] == "edited"
    assert vr.words[-2].word == "Soctra"
    assert vr.words[-1].word == "AI"


def test_load_voice_result_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(SoctraError, match="Timing JSON not found"):
        load_voice_result(tmp_path / "missing.json")
    bad = tmp_path / "bad.timing.json"
    bad.write_text(json.dumps({"audio_path": str(tmp_path / "nope.wav"), "total_duration": 2.0}), encoding="utf-8")
    with pytest.raises(SoctraError, match="Recording referenced"):
        load_voice_result(bad)


def test_align_scenes_to_voice_exact_and_darija_fallback_preserves_mode_fields(tmp_path: Path) -> None:
    audio = _write_test_wav(tmp_path / "voice.wav", duration=6.0)
    words = [
        WordTiming("First", 0.1, 0.5),
        WordTiming("we", 0.5, 0.8),
        WordTiming("hit", 0.8, 1.2),
        WordTiming("rate", 1.2, 1.6),
        WordTiming("limits", 1.6, 2.2),
        WordTiming("Then", 2.4, 2.8),
        WordTiming("cache", 2.8, 3.4),
        WordTiming("local", 3.4, 4.0),
        WordTiming("frames", 4.0, 4.8),
        WordTiming("safely", 4.8, 5.7),
    ]
    vr = VoiceResult(
        audio_path=audio,
        sample_rate=16000,
        total_duration=6.0,
        language="en",
        voice="user_recording",
        segments=[VoiceSegment(0, " ".join(w.word for w in words), 0.1, 5.7, 5.6, words)],
        words=words,
        timing_json_path=tmp_path / "voice.timing.json",
    )

    scenes = [
        ScriptScene(
            type="creator_meme_hook",
            title="Rate limits hurt",
            narration="First we hit rate limits",
            avatar_pose="shocked",
            stamp_text="BLOCKED",
            reveal_word="limits",
        ),
        ScriptScene(
            type="creator_code_walkthrough",
            title="Local cache fix",
            narration="Completely different paraphrased Darija text",  # exercises proportional fallback
            code="cache.set(key, data)",
            language="cache.py",
            highlight_lines=[1],
            code_annotations=[{"kind": "arrow", "line": 1, "label": "KEY"}],
            desk_meta={"diagram": {"left_node": "A"}},
            avatar_pose="pointing_one",
            part_badge="PART 1",
        ),
    ]
    specs = align_scenes_to_voice(scenes, vr)
    assert len(specs) == 2
    assert specs[0].start == 0.0
    assert specs[0].end == specs[1].start
    assert specs[1].end == 6.0
    assert specs[0].end > specs[0].start and specs[1].end > specs[1].start
    assert specs[0].reveal_time == pytest.approx(1.6, abs=0.05)
    assert specs[0].stamp_text == "BLOCKED"
    assert specs[1].avatar_pose == "pointing_one"
    assert specs[1].code_annotations == [{"kind": "arrow", "line": 1, "label": "KEY"}]
    assert specs[1].desk_meta == {"diagram": {"left_node": "A"}}
    assert specs[1].part_badge == "PART 1"

    # Explicit SceneSpec list is clamped cleanly
    explicit = [
        SceneSpec(type="desk_strike_swap", title="Hook", start=0.1, end=2.5, reveal_word="limits"),
        SceneSpec(type="desk_repo_card", title="End", start=2.3, end=9.0),
    ]
    aligned_explicit = align_scenes_to_voice(explicit, vr)
    assert aligned_explicit[0].start == 0.0
    assert aligned_explicit[1].start >= aligned_explicit[0].end
    assert aligned_explicit[1].end == 6.0
    assert aligned_explicit[0].reveal_time == pytest.approx(1.6, abs=0.05)


@pytest.mark.parametrize("mode", ["default", "mode5", "mode7"])
def test_build_video_from_recording_modes_never_calls_kokoro(tmp_path: Path, mode: str) -> None:
    wav = _write_test_wav(tmp_path / "rec.wav", duration=4.0)
    out_dir = tmp_path / f"out_{mode}"
    cfg = SoctraConfig(cache_dir=tmp_path / "cache", output_dir=out_dir, temp_dir=tmp_path / "tmp")
    cfg.avatar.enabled = False

    words = [AlignedWord("Today", 0.1, 0.7), AlignedWord("we", 0.8, 1.2), AlignedWord("build", 1.3, 2.0), AlignedWord("fast", 2.1, 3.6)]
    hook_type = (
        "creator_meme_hook"
        if mode == "mode7"
        else ("desk_strike_swap" if mode == "mode5" else "default_phone_scroll")
    )
    second_type = (
        "creator_code_walkthrough"
        if mode == "mode7"
        else ("desk_monitor" if mode == "mode5" else "default_cartridge")
    )
    scenes = [
        ScriptScene(type=hook_type, title="Today", narration="Today we", steps=["One", "Two"], avatar_pose="shocked"),
        ScriptScene(type=second_type, title="Build fast", narration="build fast", code="print(1)", body=["fast"], avatar_pose="pointing_one"),
    ]
    frame1 = tmp_path / "f1.jpg"
    frame2 = tmp_path / "f2.jpg"
    frame1.write_bytes(b"a")
    frame2.write_bytes(b"b")

    captured: dict = {}

    def _fake_render(specs, vr, out_mp4, **kwargs):
        captured["theme_mode"] = kwargs["theme_mode"]
        captured["audio_path"] = vr.audio_path
        captured["specs"] = specs
        Path(out_mp4).parent.mkdir(parents=True, exist_ok=True)
        Path(out_mp4).write_bytes(b"fake-mp4")
        return Path(out_mp4)

    with (
        patch("soctra.voice_studio.bridge.transcribe_and_align", return_value=_fake_transcribe_payload(words)),
        patch("soctra.pipeline.synthesize_voice", side_effect=AssertionError("Must not call Kokoro synthesize_voice")),
        patch("soctra.pipeline.render_video", side_effect=_fake_render),
        patch("soctra.pipeline.extract_interval_frames", return_value=[frame1, frame2]),
        patch("soctra.pipeline.verify_rendered_motion", return_value=[1.0]) as mock_verify,
    ):
        res = build_video_from_recording(
            title="Real Voice Reel",
            scenes=scenes,
            caption="Test caption",
            output_dir=out_dir,
            audio_path=wav,
            stem="reel",
            theme_mode=mode,
            config=cfg,
        )

    assert res.approved is False
    assert res.video_path.is_file()
    assert res.voice_result.audio_path.resolve() == wav.resolve()
    assert captured["theme_mode"] == mode
    assert captured["audio_path"].resolve() == wav.resolve()
    assert len(captured["specs"]) == 2
    assert mock_verify.call_count == 1
    if mode in {"mode5", "mode7"}:
        assert mock_verify.call_args.kwargs.get("min_mean_abs_diff") == 0.25


def test_classify_caption_keywords_multilingual_arabic_darija_spanish() -> None:
    mixed = [
        WordTiming("السلام", 0.0, 0.3),
        WordTiming("في", 0.3, 0.5),
        WordTiming("الذكاء", 0.5, 0.9),
        WordTiming("الاصطناعي", 0.9, 1.3),
        WordTiming("Soctra", 1.3, 1.7),
    ]
    tagged = classify_caption_keywords(mixed, chunk_size=5, max_highlights_per_chunk=2)
    by_word = {c.word: c.is_keyword for c in tagged}
    assert by_word["في"] is False
    assert by_word["Soctra"] is True

    spanish = [
        WordTiming("el", 0.0, 0.2),
        WordTiming("video", 0.2, 0.5),
        WordTiming("de", 0.5, 0.7),
        WordTiming("inteligencia", 0.7, 1.2),
        WordTiming("la", 1.2, 1.4),
    ]
    tagged_es = classify_caption_keywords(spanish, chunk_size=5, max_highlights_per_chunk=2)
    by_es = {c.word: c.is_keyword for c in tagged_es}
    assert by_es["el"] is False and by_es["de"] is False and by_es["la"] is False
    assert by_es["video"] is True and by_es["inteligencia"] is True


def test_cli_voice_analyze_outputs_json_and_timing_file(tmp_path: Path, capsys) -> None:
    wav = _write_test_wav(tmp_path / "sample.wav", duration=2.5)
    out_json = tmp_path / "custom" / "analysis.timing.json"
    words = [AlignedWord("مرحبا", 0.1, 0.9), AlignedWord("Soctra", 1.0, 2.0)]

    with patch(
        "soctra.voice_studio.bridge.transcribe_and_align",
        return_value=_fake_transcribe_payload(words, detected_language="ar", rtl=True),
    ):
        rc = cli_main(
            [
                "voice-analyze",
                str(wav),
                "--language",
                "ar-MA",
                "--model",
                "base",
                "--no-use-whisperx",
                "--out",
                str(out_json),
            ]
        )

    assert rc == 0
    assert out_json.is_file()
    out = capsys.readouterr().out
    parsed = json.loads(out)
    assert parsed["rtl"] is True
    assert parsed["language"] == "ar"
    assert len(parsed["words"]) == 2
    assert parsed["timing_json_path"] == str(out_json)
