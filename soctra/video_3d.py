from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from soctra.config import load_config
from soctra.models import SoctraConfig, SoctraError, ToolMissingError, VoiceResult, WordTiming


def blender_render_settings(config: SoctraConfig | None = None) -> dict[str, object]:
    """Return portrait 9:16 render settings for Blender MCP (`ahujasid/mcp-for-blender`)."""
    cfg = config or load_config()
    return {
        "width": cfg.blender.width,
        "height": cfg.blender.height,
        "fps": cfg.blender.fps,
        "render_dir": str(cfg.blender.render_dir),
    }


def _format_ass_time(seconds: float) -> str:
    cs_total = max(0, round(seconds * 100))
    h, rem = divmod(cs_total, 360_000)
    m, rem = divmod(rem, 6000)
    s, cs = divmod(rem, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def generate_word_highlight_ass(
    words: list[WordTiming],
    ass_path: Path,
    chunk_size: int = 6,
) -> Path:
    """Generate a 1080x1920 ASS subtitle file with word-by-word highlight timings."""
    header = "\n".join(
        [
            "[Script Info]",
            "ScriptType: v4.00+",
            "PlayResX: 1080",
            "PlayResY: 1920",
            "",
            "[V4+ Styles]",
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
            "Style: Soctra,Arial,54,&H00F8DF38,&H00CBD5E1,&H00141A24,&H800B0E14,-1,0,0,0,100,100,0,0,1,4,0,2,72,72,240,1",
            "",
            "[Events]",
            "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        ]
    )

    events: list[str] = []
    for i in range(0, len(words), chunk_size):
        chunk = words[i : i + chunk_size]
        if not chunk:
            continue
        start_str = _format_ass_time(chunk[0].start)
        end_str = _format_ass_time(chunk[-1].end)
        karaoke_parts: list[str] = []
        for w in chunk:
            dur_cs = max(1, round((w.end - w.start) * 100))
            clean_word = w.word.replace("{", "").replace("}", "")
            karaoke_parts.append(f"{{\\kf{dur_cs}}}{clean_word}")
        events.append(f"Dialogue: 0,{start_str},{end_str},Soctra,,0,0,0,,{' '.join(karaoke_parts)}")

    out = Path(ass_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(header + "\n" + "\n".join(events) + "\n", encoding="utf-8")
    return out


def render_blender_3d_video(
    clip_or_frames: Path,
    voice_result: VoiceResult,
    output_path: Path,
    fps: int = 30,
    burn_captions: bool = True,
) -> Path:
    """Combine a Blender 3D clip or PNG frame sequence with Kokoro audio and word captions."""
    if shutil.which("ffmpeg") is None:
        raise ToolMissingError("ffmpeg is required to composite Blender 3D videos.")

    src = Path(clip_or_frames)
    if not src.exists():
        raise SoctraError(f"Blender 3D input not found: {src}")

    audio_path = Path(voice_result.audio_path)
    if not audio_path.is_file():
        raise SoctraError(f"Voiceover audio file not found: {audio_path}")

    out_file = Path(output_path).resolve()
    out_file.parent.mkdir(parents=True, exist_ok=True)
    temp_ass: Path | None = None

    try:
        vf_parts = [
            "scale=1080:1920:force_original_aspect_ratio=increase",
            "crop=1080:1920",
        ]

        if burn_captions:
            words = list(voice_result.words)
            if not words and Path(voice_result.timing_json_path).is_file():
                data = json.loads(Path(voice_result.timing_json_path).read_text(encoding="utf-8"))
                words = [WordTiming(**w) for w in data.get("words", [])]
            if words:
                temp_ass = out_file.with_suffix(".ass")
                generate_word_highlight_ass(words, temp_ass)
                escaped_ass = str(temp_ass).replace("\\", "/").replace(":", "\\:")
                vf_parts.append(f"ass='{escaped_ass}'")

        cmd = ["ffmpeg", "-y"]
        if src.is_dir():
            pngs = sorted(src.glob("*.png"))
            if not pngs:
                raise SoctraError(f"No PNG frames found in Blender output directory: {src}")
            cmd.extend(["-framerate", str(fps), "-pattern_type", "glob", "-i", str(src / "*.png")])
        else:
            cmd.extend(["-stream_loop", "-1", "-i", str(src)])

        cmd.extend(
            [
                "-i",
                str(audio_path),
                "-t",
                f"{voice_result.total_duration:.3f}",
                "-vf",
                ",".join(vf_parts),
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-shortest",
                str(out_file),
            ]
        )

        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out_file.is_file():
            err_tail = (proc.stderr or proc.stdout or "Unknown ffmpeg error").strip().splitlines()[-1]
            raise SoctraError(f"Blender 3D video composite failed: {err_tail}")
        return out_file
    finally:
        if temp_ass is not None:
            temp_ass.unlink(missing_ok=True)
