import json
from pathlib import Path

from soctra.exporters import format_srt_time, format_txt_time, write_exports
from soctra.models import Segment, TranscriptResult, VideoRef


def test_time_formatting() -> None:
    assert format_txt_time(5.0) == "00:05"
    assert format_txt_time(3665.0) == "01:01:05"
    assert format_srt_time(65.25) == "00:01:05,250"
    assert format_srt_time(3661.005) == "01:01:01,005"


def test_write_exports_creates_all_four_formats(tmp_path: Path) -> None:
    ref = VideoRef(platform="youtube", video_id="vid123", url="https://youtu.be/vid123")
    res = TranscriptResult(
        video=ref,
        language="en",
        source="captions",
        segments=[
            Segment(start=0.0, end=2.5, text="First line."),
            Segment(start=65.25, end=68.5, text="Second line."),
        ],
        text="First line.\nSecond line.",
    )

    files = write_exports(res, tmp_path)
    assert set(files.keys()) == {"txt", "md", "srt", "json"}
    for p in files.values():
        assert p.is_file()

    txt = files["txt"].read_text(encoding="utf-8")
    assert "[00:00] First line." in txt
    assert "[01:05] Second line." in txt

    md = files["md"].read_text(encoding="utf-8")
    assert "# Transcript: youtube / vid123" in md
    assert "**Language:** en" in md
    assert "**[01:05]** Second line." in md

    srt = files["srt"].read_text(encoding="utf-8")
    assert "1\n00:00:00,000 --> 00:00:02,500\nFirst line." in srt
    assert "2\n00:01:05,250 --> 00:01:08,500\nSecond line." in srt

    payload = json.loads(files["json"].read_text(encoding="utf-8"))
    assert payload["platform"] == "youtube"
    assert payload["video_id"] == "vid123"
    assert len(payload["segments"]) == 2
