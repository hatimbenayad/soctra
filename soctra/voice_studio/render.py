from __future__ import annotations

import json
import math
import shutil
import subprocess
import uuid
from pathlib import Path
from typing import Any, Callable

import numpy as np
from PIL import Image, ImageDraw

from soctra.models import SoctraError, ToolMissingError

from .captions import build_mode8_ass
from .models import BackgroundSpec, VoiceStudioProject

StageCallback = Callable[[str, str], None] | None


def _emit(on_stage: StageCallback, stage: str, message: str) -> None:
    if on_stage is not None:
        on_stage(stage, message)


def _hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    c = (hex_color or "#000000").lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6:
        c = "000000"
    return int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16)


def _escape_ffmpeg_filter_path(path: Path) -> str:
    # Escape for ffmpeg filter args (subtitles/ass filter path).
    s = str(path.resolve())
    s = s.replace("\\", "/")
    s = s.replace(":", "\\:")
    s = s.replace("'", "\\'")
    s = s.replace(",", "\\,")
    return s


def _draw_vignette(img: Image.Image, strength: float = 0.18) -> Image.Image:
    w, h = img.size
    y, x = np.ogrid[0:h, 0:w]
    cx, cy = w / 2.0, h / 2.0
    rx, ry = w * 0.75, h * 0.75
    # normalized ellipse distance
    d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
    d = np.clip(d, 0.0, 1.5)
    alpha = (d * 255 * strength).astype(np.uint8)
    overlay = np.zeros((h, w, 4), dtype=np.uint8)
    overlay[..., 3] = alpha
    vignette = Image.fromarray(overlay, mode="RGBA")
    base = img.convert("RGBA")
    base.alpha_composite(vignette)
    return base.convert("RGB")


def _draw_grid(draw: ImageDraw.ImageDraw, w: int, h: int, *, color: tuple[int, int, int], step: int = 72, alpha: int = 40) -> None:
    # Draw subtle grid lines by blending manually via separate layer is overkill; use stippled lines.
    line_color = (*color, alpha)
    # PIL draw doesn't support alpha on RGB directly; caller should pass RGBA image draw when needed.
    for x in range(0, w + 1, step):
        draw.line([(x, 0), (x, h)], fill=line_color, width=1)
    for y in range(0, h + 1, step):
        draw.line([(0, y), (w, y)], fill=line_color, width=1)


def generate_background_image(bg: BackgroundSpec, out_png: Path, width: int = 1080, height: int = 1920) -> Path:
    """Render a 1080x1920 background PNG for solid/gradient/soctra_theme."""
    out = Path(out_png)
    out.parent.mkdir(parents=True, exist_ok=True)

    kind = (bg.kind or "gradient").lower()
    if kind == "solid":
        img = Image.new("RGB", (width, height), _hex_to_rgb(bg.color))
        img.save(out, format="PNG")
        return out

    if kind == "gradient":
        c1 = np.array(_hex_to_rgb(bg.gradient_from), dtype=np.float32)
        c2 = np.array(_hex_to_rgb(bg.gradient_to), dtype=np.float32)
        # angle: 0=left->right, 90=top->bottom
        angle = math.radians(float(bg.gradient_angle))
        dx = math.cos(angle)
        dy = math.sin(angle)
        yy, xx = np.mgrid[0:height, 0:width]
        # normalize coords to -0.5..0.5
        xn = (xx / max(1, width - 1)) - 0.5
        yn = (yy / max(1, height - 1)) - 0.5
        t = (xn * dx + yn * dy)
        # normalize t to 0..1
        t_min, t_max = float(t.min()), float(t.max())
        if t_max - t_min < 1e-6:
            t = np.zeros_like(t)
        else:
            t = (t - t_min) / (t_max - t_min)
        t = t[..., None]
        arr = (c1 * (1.0 - t) + c2 * t).clip(0, 255).astype(np.uint8)
        img = Image.fromarray(arr, mode="RGB")
        img = _draw_vignette(img, strength=0.10)
        img.save(out, format="PNG")
        return out

    if kind == "soctra_theme":
        theme = (bg.soctra_theme or "paper_grid").lower()
        if theme == "paper_grid":
            base = Image.new("RGBA", (width, height), (250, 250, 249, 255))
            draw = ImageDraw.Draw(base, "RGBA")
            _draw_grid(draw, width, height, color=(17, 19, 24), step=72, alpha=18)
            # margin line
            draw.line([(140, 0), (140, height)], fill=(200, 70, 70, 40), width=2)
            img = _draw_vignette(base.convert("RGB"), strength=0.05)
        elif theme == "dark_navy_grid":
            base = Image.new("RGBA", (width, height), (11, 18, 32, 255))
            draw = ImageDraw.Draw(base, "RGBA")
            _draw_grid(draw, width, height, color=(148, 163, 184), step=72, alpha=24)
            # smooth radial accent glow (soft falloff, no hard ellipse edges)
            yy, xx = np.mgrid[0:height, 0:width].astype(np.float32)
            cx, cy = width * 0.5, height * 0.28
            rx, ry = width * 0.72, height * 0.36
            dist = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
            falloff = np.clip(1.0 - dist, 0.0, 1.0) ** 2
            glow_arr = np.zeros((height, width, 4), dtype=np.uint8)
            glow_arr[..., 0] = 30
            glow_arr[..., 1] = 58
            glow_arr[..., 2] = 138
            glow_arr[..., 3] = (falloff * 92.0).clip(0, 255).astype(np.uint8)
            base.alpha_composite(Image.fromarray(glow_arr, mode="RGBA"))
            img = _draw_vignette(base.convert("RGB"), strength=0.18)
        elif theme == "dark_ide":
            base = Image.new("RGBA", (width, height), (17, 19, 24, 255))
            draw = ImageDraw.Draw(base, "RGBA")
            _draw_grid(draw, width, height, color=(100, 116, 139), step=64, alpha=18)
            # faux code gutter
            draw.rectangle([(0, 0), (110, height)], fill=(15, 23, 42, 180))
            for i, y in enumerate(range(120, height - 120, 72)):
                wline = 320 + (i % 4) * 90
                draw.rounded_rectangle([(150, y), (150 + wline, y + 18)], radius=6, fill=(51, 65, 85, 120))
            img = _draw_vignette(base.convert("RGB"), strength=0.20)
        elif theme == "editorial_desk":
            base = Image.new("RGBA", (width, height), (245, 241, 234, 255))
            draw = ImageDraw.Draw(base, "RGBA")
            _draw_grid(draw, width, height, color=(30, 41, 59), step=80, alpha=16)
            # paper sheet
            draw.rectangle([(90, 180), (width - 90, height - 260)], fill=(250, 250, 249, 235), outline=(17, 19, 24, 35), width=2)
            # red ink mark
            draw.line([(160, 360), (width - 180, 350)], fill=(185, 28, 28, 120), width=6)
            draw.ellipse([(width - 280, 300), (width - 170, 410)], outline=(185, 28, 28, 110), width=5)
            img = _draw_vignette(base.convert("RGB"), strength=0.06)
        else:
            img = Image.new("RGB", (width, height), _hex_to_rgb("#0F172A"))
        img.save(out, format="PNG")
        return out

    # For image/video kinds, caller should handle directly; generate a fallback.
    img = Image.new("RGB", (width, height), _hex_to_rgb(bg.color))
    img.save(out, format="PNG")
    return out


def _ffmpeg_bin() -> str:
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise ToolMissingError("ffmpeg is required to render Voice Studio videos. Install ffmpeg and try again.")
    return ffmpeg


def render_voice_studio_ffmpeg(
    project: VoiceStudioProject,
    output_path: Path,
    *,
    fps: int = 30,
    on_stage: StageCallback = None,
) -> Path:
    """Render MP4 by combining background + ASS captions + original uploaded audio. Original audio is never re-encoded except AAC mux."""
    ffmpeg = _ffmpeg_bin()
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    tmp_dir = out.parent / ".tmp_voice_studio"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    run_id = uuid.uuid4().hex[:8]
    ass_path = tmp_dir / f"captions_{run_id}.ass"
    bg_png: Path | None = None

    audio_path = Path(project.audio.path)
    if not audio_path.is_file():
        raise SoctraError(f"Original audio file not found: {audio_path}")

    try:
        _emit(on_stage, "preparing_render", "Preparing background and captions")
        build_mode8_ass(project.segments, project.style, ass_path, rtl=bool(project.rtl))

        bg = project.background
        kind = (bg.kind or "gradient").lower()
        vf_ass = f"ass='{_escape_ffmpeg_filter_path(ass_path)}'"
        duration = max(0.1, float(project.audio.duration or 0.0))

        cmd: list[str] = [ffmpeg, "-y", "-v", "error"]

        base_vf = f"scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps={fps},{vf_ass},format=yuv420p"
        if kind in {"solid", "gradient", "soctra_theme"}:
            bg_png = tmp_dir / f"bg_{run_id}.png"
            generate_background_image(bg, bg_png)
            cmd += ["-loop", "1", "-framerate", str(fps), "-i", str(bg_png)]
            vf = base_vf
        elif kind == "image":
            media = Path(bg.media_path) if bg.media_path else None
            if not media or not media.is_file():
                raise SoctraError("Background image file is missing. Please upload the image again.")
            cmd += ["-loop", "1", "-framerate", str(fps), "-i", str(media)]
            vf = base_vf
        elif kind == "video":
            media = Path(bg.media_path) if bg.media_path else None
            if not media or not media.is_file():
                raise SoctraError("Background video file is missing. Please upload the video again.")
            cmd += ["-stream_loop", "-1", "-i", str(media)]
            vf = base_vf
        else:
            # Fallback to gradient
            bg_png = tmp_dir / f"bg_{run_id}.png"
            generate_background_image(BackgroundSpec(kind="gradient"), bg_png)
            cmd += ["-loop", "1", "-framerate", str(fps), "-i", str(bg_png)]
            vf = base_vf

        # Original audio as second input
        cmd += ["-i", str(audio_path)]

        _emit(on_stage, "rendering_video", "Rendering captioned video")
        cmd += [
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-t",
            f"{duration:.3f}",
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            "-shortest",
            str(out),
        ]

        _emit(on_stage, "encoding_mp4", "Encoding MP4")
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out.is_file() or out.stat().st_size == 0:
            tail = (proc.stderr or proc.stdout or "ffmpeg failed to render the video.").strip().splitlines()[-1]
            raise SoctraError(f"Voice Studio render failed: {tail}")

        return out
    finally:
        try:
            if ass_path.exists():
                ass_path.unlink()
        except Exception:
            pass
        try:
            if bg_png and bg_png.exists():
                bg_png.unlink()
        except Exception:
            pass
        # clean tmp dir if empty
        try:
            if tmp_dir.exists() and not any(tmp_dir.iterdir()):
                tmp_dir.rmdir()
        except Exception:
            pass


def render_voice_studio_remotion(
    project: VoiceStudioProject,
    output_path: Path,
    *,
    fps: int = 30,
    video_dir: Path | None = None,
    on_stage: StageCallback = None,
) -> Path:
    """Render via Remotion Mode 8. Stages the original audio and optional bg media in video/public."""
    _emit(on_stage, "preparing_render", "Preparing Remotion project")
    remotion_dir = Path(video_dir) if video_dir is not None else (Path(__file__).resolve().parent.parent.parent / "video")
    if not (remotion_dir / "node_modules").exists():
        raise ToolMissingError(
            f"Remotion dependencies are not installed in '{remotion_dir}'. Run: cd {remotion_dir} && npm install"
        )
    npx = shutil.which("npx")
    node = shutil.which("node")
    if npx is None or node is None:
        raise ToolMissingError("Node.js and npx are required for Remotion rendering. Install Node.js 20+.")

    public_dir = remotion_dir / "public"
    public_dir.mkdir(parents=True, exist_ok=True)
    run_id = uuid.uuid4().hex[:8]

    audio_src = Path(project.audio.path)
    if not audio_src.is_file():
        raise SoctraError(f"Original audio file not found: {audio_src}")

    staged_audio = public_dir / f"staged_m8_{run_id}{audio_src.suffix.lower() or '.wav'}"
    staged_bg: Path | None = None
    staged_props = remotion_dir / f"staged_m8_props_{run_id}.json"
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    try:
        shutil.copy2(audio_src, staged_audio)

        bg_payload: dict[str, Any] = project.background.to_dict()
        kind = (project.background.kind or "gradient").lower()
        if kind in {"image", "video"} and project.background.media_path:
            media = Path(project.background.media_path)
            if not media.is_file():
                raise SoctraError("Background media file is missing. Please upload it again.")
            staged_bg = public_dir / f"staged_m8_bg_{run_id}{media.suffix.lower()}"
            shutil.copy2(media, staged_bg)
            bg_payload["media_path"] = staged_bg.name  # public-relative

        props = {
            "title": "Voice Studio",
            "audioFile": staged_audio.name,
            "totalDuration": float(project.audio.duration or 0.0),
            "themeMode": "mode8",
            "fps": fps,
            "scenes": [
                {
                    "type": "voice_studio_caption",
                    "title": "Voice Studio",
                    "start": 0.0,
                    "end": float(project.audio.duration or 0.0),
                }
            ],
            "words": [w.to_dict() for w in project.words],
            "voiceStudio": {
                "segments": [s.to_dict() for s in project.segments],
                "words": [w.to_dict() for w in project.words],
                "style": project.style.to_dict(),
                "background": bg_payload,
                "rtl": bool(project.rtl),
                "audioFile": staged_audio.name,
            },
        }
        staged_props.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")

        _emit(on_stage, "rendering_video", "Rendering with Remotion")
        cmd = [
            npx,
            "remotion",
            "render",
            "src/index.ts",
            "ExplainerVideo",
            str(out.resolve()),
            f"--props={staged_props.resolve()}",
        ]
        _emit(on_stage, "encoding_mp4", "Encoding MP4")
        proc = subprocess.run(cmd, cwd=str(remotion_dir), capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out.is_file() or out.stat().st_size == 0:
            tail = (proc.stderr or proc.stdout or "Remotion render failed.").strip().splitlines()[-1]
            raise SoctraError(f"Remotion Voice Studio render failed: {tail}")
        return out
    finally:
        try:
            if staged_audio.exists():
                staged_audio.unlink()
        except Exception:
            pass
        try:
            if staged_bg and staged_bg.exists():
                staged_bg.unlink()
        except Exception:
            pass
        try:
            if staged_props.exists():
                staged_props.unlink()
        except Exception:
            pass


def render_voice_studio_video(
    project: VoiceStudioProject,
    output_path: Path,
    *,
    engine: str = "ffmpeg",
    fps: int = 30,
    video_dir: Path | None = None,
    on_stage: StageCallback = None,
) -> Path:
    engine = (engine or "ffmpeg").lower().strip()
    if engine not in {"ffmpeg", "remotion", "auto"}:
        raise SoctraError("Render engine must be one of: ffmpeg, remotion, auto.")

    if engine == "ffmpeg":
        return render_voice_studio_ffmpeg(project, output_path, fps=fps, on_stage=on_stage)
    if engine == "remotion":
        return render_voice_studio_remotion(project, output_path, fps=fps, video_dir=video_dir, on_stage=on_stage)

    # auto: prefer ffmpeg when available (fast/local). If not, try remotion.
    if shutil.which("ffmpeg"):
        return render_voice_studio_ffmpeg(project, output_path, fps=fps, on_stage=on_stage)
    # fall back to remotion
    return render_voice_studio_remotion(project, output_path, fps=fps, video_dir=video_dir, on_stage=on_stage)
