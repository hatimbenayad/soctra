from __future__ import annotations

import subprocess
from pathlib import Path
from unittest.mock import patch

import pytest

from soctra.models import SoctraError, ToolMissingError
from soctra.ref_analysis import analyze_reference_video, parse_video_md

SAMPLE_VIDEO_MD = """# VIDEO.md — Reference Breakdown

## Shot 1 (00:00 - 00:02.5) — coded / graph paper desk
- Production: whiteboard / coded motion graphics
- OCR: Why Local AI Wins

## Shot 2 (00:02.5 - 00:06.0) — coded
- Production: coded terminal overlay
- OCR: pip install soctra

## Shot 3 (00:06.0 - 00:09.0) — coded
- Production: coded diagram
"""


def test_parse_video_md_extracts_shots_pacing_and_suggests_mode5() -> None:
    report = parse_video_md(SAMPLE_VIDEO_MD, source="sample.md")
    assert report.shot_count == 3
    assert report.total_duration == 9.0
    assert report.min_shot_duration == 2.5
    assert report.max_shot_duration == 3.5
    assert report.avg_shot_duration == 3.0
    assert report.suggested_mode == "mode5"
    assert report.shots[0].ocr_text == "Why Local AI Wins"
    assert report.shots[1].ocr_text == "pip install soctra"


def test_parse_video_md_suggests_apple_mode_for_keynote_style() -> None:
    md = """
- 0s - 3s: Product reveal keynote hero (coded)
- 3s - 7s: Dark mode 3D mockup callout (coded)
"""
    report = parse_video_md(md)
    assert report.shot_count == 2
    assert report.suggested_mode == "apple"


def test_analyze_reference_video_parses_existing_md_without_external_tool(tmp_path: Path) -> None:
    md_file = tmp_path / "VIDEO.md"
    md_file.write_text(SAMPLE_VIDEO_MD, encoding="utf-8")

    with patch("soctra.ref_analysis.shutil.which", return_value=None):
        report = analyze_reference_video(md_file)

    assert report.shot_count == 3
    assert report.source == str(md_file)


def test_analyze_reference_video_raises_tool_missing_for_mp4_when_rea_video_absent(
    tmp_path: Path,
) -> None:
    clip = tmp_path / "demo.mp4"
    clip.write_bytes(b"fake-mp4")

    with patch("soctra.ref_analysis.shutil.which", return_value=None):
        with pytest.raises(ToolMissingError, match="rea-video"):
            analyze_reference_video(clip)


def test_analyze_reference_video_invokes_rea_video_safely_without_shell(tmp_path: Path) -> None:
    clip = tmp_path / "demo.mp4"
    clip.write_bytes(b"fake-mp4")
    out_dir = tmp_path / "out"

    def _fake_run(cmd, **kwargs):
        assert kwargs["shell"] is False
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "VIDEO.md").write_text(SAMPLE_VIDEO_MD, encoding="utf-8")
        return subprocess.CompletedProcess(args=cmd, returncode=0, stdout="", stderr="")

    with (
        patch("soctra.ref_analysis.shutil.which", return_value="/usr/local/bin/rea-video"),
        patch("soctra.ref_analysis.subprocess.run", side_effect=_fake_run) as mock_run,
    ):
        report = analyze_reference_video(clip, output_dir=out_dir)

    assert report.shot_count == 3
    assert report.suggested_mode == "mode5"
    assert mock_run.call_args[0][0] == ["/usr/local/bin/rea-video", str(clip), "--output", str(out_dir)]


def test_parse_video_md_rejects_empty_or_unstructured_input() -> None:
    with pytest.raises(SoctraError, match="empty"):
        parse_video_md("   ")
    with pytest.raises(SoctraError, match="No shot timestamp ranges"):
        parse_video_md("# Notes\nJust some plain text without timings.")
