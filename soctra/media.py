from __future__ import annotations

import html
import re
import shutil
import subprocess
from pathlib import Path

from soctra.models import (
    CookiesRequiredError,
    NetworkError,
    NoSpeechError,
    PrivateVideoError,
    Segment,
    SoctraError,
    ToolMissingError,
    VideoNotFoundError,
    VideoRef,
)

_TIMESTAMP_LINE_RE = re.compile(
    r"^(?:(\d{2}):)?(\d{2}):(\d{2})\.(\d{3})\s+-->\s+(?:(\d{2}):)?(\d{2}):(\d{2})\.(\d{3})"
)
_TAG_RE = re.compile(r"<[^>]+>")


def _require_tool(name: str, install_hint: str) -> None:
    if shutil.which(name) is None:
        raise ToolMissingError(f"Required tool '{name}' was not found on PATH. {install_hint}")


def _parse_vtt_time(hours: str | None, minutes: str, seconds: str, millis: str) -> float:
    h = int(hours) if hours else 0
    m = int(minutes)
    s = int(seconds)
    ms = int(millis)
    return h * 3600 + m * 60 + s + ms / 1000.0


def parse_vtt(vtt_text: str) -> list[Segment]:
    """Parse WebVTT subtitle content into clean, deduplicated Segments."""
    segments: list[Segment] = []
    lines = vtt_text.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        match = _TIMESTAMP_LINE_RE.match(line)
        if not match:
            i += 1
            continue

        start = _parse_vtt_time(match.group(1), match.group(2), match.group(3), match.group(4))
        end = _parse_vtt_time(match.group(5), match.group(6), match.group(7), match.group(8))
        i += 1

        text_lines: list[str] = []
        while i < len(lines) and lines[i].strip() != "":
            cleaned = _TAG_RE.sub("", lines[i]).strip()
            cleaned = html.unescape(cleaned)
            if cleaned:
                text_lines.append(cleaned)
            i += 1

        cue_text = " ".join(text_lines).strip()
        if cue_text and (not segments or segments[-1].text != cue_text):
            segments.append(Segment(start=start, end=end, text=cue_text))

    return segments


def _map_ytdlp_error(stderr: str, cookies_file: Path | None) -> SoctraError:
    low = stderr.lower()
    if any(k in low for k in ("private video", "this account is private", "private account", "granted access")):
        return PrivateVideoError("This video is from a private account or is restricted.")
    if any(k in low for k in ("cookies", "sign in to confirm", "login required", "authentication required")):
        if cookies_file is None:
            return CookiesRequiredError(
                "This public video was blocked without login. "
                "You can provide an optional cookies_file (use a throwaway account only; see README)."
            )
        return CookiesRequiredError("Authentication failed even with the provided cookies file.")
    if any(k in low for k in ("video unavailable", "video is unavailable", "has been removed", "not found", "404", "deleted")):
        return VideoNotFoundError("This video was deleted or is no longer available.")
    if any(k in low for k in ("getaddrinfo", "timed out", "timeout", "connection", "network", "unable to download")):
        return NetworkError("Network error while contacting the video platform. Check your connection and try again.")
    if any(k in low for k in ("no audio", "no video formats found", "requested format is not available")):
        return NoSpeechError("This post does not contain an audio stream.")
    first_line = stderr.strip().splitlines()[-1] if stderr.strip() else "Unknown yt-dlp error."
    return SoctraError(f"Could not process video: {first_line}")


def fetch_youtube_captions(
    video: VideoRef,
    temp_dir: Path,
    language: str | None = None,
    cookies_file: Path | None = None,
) -> tuple[list[Segment], str] | None:
    """Attempt to fetch existing YouTube captions via yt-dlp without downloading audio."""
    _require_tool("yt-dlp", "Install with: pip install yt-dlp")
    temp_dir.mkdir(parents=True, exist_ok=True)

    prefix = f"{video.platform}_{video.video_id}"
    out_template = str(temp_dir / f"{prefix}.%(ext)s")
    sub_lang = language or "en"

    cmd = [
        "yt-dlp",
        "--skip-download",
        "--write-subs",
        "--write-auto-subs",
        "--sub-format",
        "vtt",
        "--sub-langs",
        f"{sub_lang},{sub_lang}.*",
        "--no-playlist",
        "--no-warnings",
        "-o",
        out_template,
    ]
    if cookies_file is not None:
        cmd.extend(["--cookies", str(cookies_file)])
    cmd.append(video.url)

    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    vtt_files = sorted(temp_dir.glob(f"{prefix}*.vtt"))
    if not vtt_files:
        if proc.returncode != 0 and proc.stderr.strip():
            # Only raise hard errors (private/deleted/network); otherwise fall back to audio STT.
            low = proc.stderr.lower()
            if any(k in low for k in ("private", "unavailable", "removed", "getaddrinfo", "timed out")):
                raise _map_ytdlp_error(proc.stderr, cookies_file)
        return None

    vtt_path = vtt_files[0]
    try:
        segments = parse_vtt(vtt_path.read_text(encoding="utf-8", errors="replace"))
    finally:
        for vf in vtt_files:
            vf.unlink(missing_ok=True)

    if not segments:
        return None

    # Extract language from filename like youtube_id.en.vtt
    parts = vtt_path.stem.split(".")
    detected_lang = parts[-1] if len(parts) >= 2 else sub_lang
    return segments, detected_lang


def download_and_prepare_audio(
    video: VideoRef,
    temp_dir: Path,
    cookies_file: Path | None = None,
) -> tuple[Path, list[Path]]:
    """Download audio-only stream via yt-dlp and convert to 16 kHz mono WAV via ffmpeg."""
    _require_tool("yt-dlp", "Install with: pip install yt-dlp")
    _require_tool("ffmpeg", "Install ffmpeg and add it to PATH (see README).")
    temp_dir.mkdir(parents=True, exist_ok=True)

    prefix = f"{video.platform}_{video.video_id}"
    out_template = str(temp_dir / f"{prefix}.%(ext)s")

    cmd = [
        "yt-dlp",
        "-f",
        "bestaudio/best",
        "-x",
        "--no-playlist",
        "--no-warnings",
        "-o",
        out_template,
    ]
    if cookies_file is not None:
        cmd.extend(["--cookies", str(cookies_file)])
    cmd.append(video.url)

    proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise _map_ytdlp_error(proc.stderr, cookies_file)

    downloaded = [p for p in temp_dir.glob(f"{prefix}.*") if p.suffix.lower() not in {".wav", ".vtt", ".part"}]
    if not downloaded:
        raise NoSpeechError("No downloadable audio stream was found for this link.")

    raw_audio = downloaded[0]
    wav_path = temp_dir / f"{prefix}.wav"

    ff_cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(raw_audio),
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(wav_path),
    ]
    ff_proc = subprocess.run(ff_cmd, capture_output=True, text=True, check=False)
    if ff_proc.returncode != 0 or not wav_path.is_file():
        raise SoctraError("ffmpeg failed to convert the audio stream.")

    return wav_path, [raw_audio, wav_path]


def cleanup_temp_files(paths: list[Path], keep_audio: bool) -> None:
    """Delete temporary audio files unless keep_audio is True."""
    if keep_audio:
        return
    for path in paths:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            pass
