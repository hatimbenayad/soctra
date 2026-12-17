from __future__ import annotations

import json
from pathlib import Path

from soctra.models import SoctraError, TranscriptResult


def format_txt_time(seconds: float) -> str:
    total = max(0, int(seconds))
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h:02d}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def format_srt_time(seconds: float) -> str:
    ms_total = max(0, round(seconds * 1000))
    h, rem = divmod(ms_total, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def render_txt(result: TranscriptResult) -> str:
    lines = [f"[{format_txt_time(seg.start)}] {seg.text}" for seg in result.segments]
    return "\n".join(lines) + "\n"


def render_md(result: TranscriptResult) -> str:
    header = [
        f"# Transcript: {result.video.platform} / {result.video.video_id}",
        "",
        f"- **URL:** {result.video.url}",
        f"- **Language:** {result.language}",
        f"- **Source:** {result.source}",
        "",
        "## Transcript",
        "",
    ]
    body = [f"- **[{format_txt_time(seg.start)}]** {seg.text}" for seg in result.segments]
    return "\n".join(header + body) + "\n"


def render_srt(result: TranscriptResult) -> str:
    blocks: list[str] = []
    for idx, seg in enumerate(result.segments, start=1):
        blocks.append(
            f"{idx}\n{format_srt_time(seg.start)} --> {format_srt_time(seg.end)}\n{seg.text}"
        )
    return "\n\n".join(blocks) + "\n"


def render_json(result: TranscriptResult) -> str:
    payload = {
        "platform": result.video.platform,
        "video_id": result.video.video_id,
        "url": result.video.url,
        "language": result.language,
        "source": result.source,
        "text": result.text,
        "segments": [seg.to_dict() for seg in result.segments],
    }
    return json.dumps(payload, indent=2, ensure_ascii=False) + "\n"


def write_exports(result: TranscriptResult, output_dir: Path) -> dict[str, Path]:
    """Write .txt, .md, .srt, and .json outputs for a TranscriptResult."""
    out_dir = Path(output_dir)
    stem = f"{result.video.platform}_{result.video.video_id}"
    try:
        out_dir.mkdir(parents=True, exist_ok=True)
        files = {
            "txt": out_dir / f"{stem}.txt",
            "md": out_dir / f"{stem}.md",
            "srt": out_dir / f"{stem}.srt",
            "json": out_dir / f"{stem}.json",
        }
        files["txt"].write_text(render_txt(result), encoding="utf-8")
        files["md"].write_text(render_md(result), encoding="utf-8")
        files["srt"].write_text(render_srt(result), encoding="utf-8")
        files["json"].write_text(render_json(result), encoding="utf-8")
    except OSError as exc:
        raise SoctraError(f"Could not write transcript files to '{out_dir}': {exc}") from exc

    result.output_files = files
    return files
