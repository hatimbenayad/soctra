from pathlib import Path
import pytest

from soctra.api import TranscriptQueue, transcribe, transcribe_batch
from soctra.models import JobStatus, PrivateVideoError, Segment, SoctraConfig


def _make_cfg(tmp_path: Path) -> SoctraConfig:
    return SoctraConfig(
        cache_dir=tmp_path / "cache",
        output_dir=tmp_path / "output",
        temp_dir=tmp_path / "tmp",
    )


def test_transcribe_youtube_captions_skips_whisper(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    cfg = _make_cfg(tmp_path)
    monkeypatch.setattr(
        "soctra.api.fetch_youtube_captions",
        lambda video, temp_dir, language=None, cookies_file=None: (
            [Segment(start=0.0, end=2.0, text="From captions")],
            "en",
        ),
    )

    def fail_if_called(*args, **kwargs):
        raise AssertionError("Should not download or run whisper when captions exist")

    monkeypatch.setattr("soctra.api.download_and_prepare_audio", fail_if_called)
    monkeypatch.setattr("soctra.api.transcribe_audio", fail_if_called)

    res = transcribe("https://youtu.be/abc123", config=cfg)
    assert res.source == "captions"
    assert res.cached is False
    assert res.text == "From captions"
    assert set(res.output_files.keys()) == {"txt", "md", "srt", "json"}

    # Second call hits cache
    res2 = transcribe("https://www.youtube.com/watch?v=abc123", config=cfg)
    assert res2.cached is True
    assert res2.text == "From captions"


def test_transcribe_youtube_falls_back_to_whisper(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    cfg = _make_cfg(tmp_path)
    wav = tmp_path / "tmp" / "youtube_no_cap.wav"
    wav.parent.mkdir(parents=True, exist_ok=True)
    wav.write_bytes(b"RIFF")

    monkeypatch.setattr("soctra.api.fetch_youtube_captions", lambda *args, **kwargs: None)
    monkeypatch.setattr("soctra.api.download_and_prepare_audio", lambda *args, **kwargs: (wav, [wav]))
    monkeypatch.setattr(
        "soctra.api.transcribe_audio",
        lambda *args, **kwargs: ([Segment(start=0.0, end=1.0, text="Fallback speech")], "en"),
    )

    res = transcribe("https://youtu.be/no_cap", config=cfg)
    assert res.source == "whisper"
    assert res.text == "Fallback speech"
    assert not wav.exists()  # cleaned up when keep_audio=False


def test_transcribe_batch_isolates_failures_and_reports_progress(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    cfg = _make_cfg(tmp_path)
    wav = tmp_path / "tmp" / "ig.wav"
    wav.parent.mkdir(parents=True, exist_ok=True)
    wav.write_bytes(b"RIFF")

    def fake_download(video, temp_dir, cookies_file=None):
        if video.video_id == "priv1":
            raise PrivateVideoError("Private account.")
        return wav, [wav]

    monkeypatch.setattr("soctra.api.download_and_prepare_audio", fake_download)
    monkeypatch.setattr(
        "soctra.api.transcribe_audio",
        lambda *args, **kwargs: ([Segment(start=0.0, end=1.0, text="Public reel")], "en"),
    )

    events: list[JobStatus] = []
    statuses = transcribe_batch(
        [
            "https://www.instagram.com/reel/priv1/",
            "https://www.instagram.com/reel/pub2/",
        ],
        config=cfg,
        on_progress=events.append,
    )

    assert len(statuses) == 2
    assert statuses[0].state == "failed"
    assert "Private" in (statuses[0].error or "")
    assert statuses[1].state == "done"
    assert statuses[1].result is not None
    assert statuses[1].result.text == "Public reel"
    assert any(s.state == "queued" for s in events)
    assert any(s.state == "transcribing" for s in events)
