"""Reference video forensics adapter and VIDEO.md parser (JuneYaooo/rea-video)."""

from __future__ import annotations

import re
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

from soctra.models import SoctraError, ToolMissingError

_SHOT_RANGE_RE = re.compile(
    r"(?P<start>(?:\d+:)?\d+(?:\.\d+)?s?)\s*(?:-|–|—|->|to)\s*(?P<end>(?:\d+:)?\d+(?:\.\d+)?s?)",
    re.IGNORECASE,
)
_METHOD_RE = re.compile(
    r"\b(?P<method>coded|code\s*render|motion\s*graphics|filmed|live\s*action|ai[- ]?generated|ai\s*video|3d\s*(?:render|animation|scene)|blender|mixed|screen\s*recording|whiteboard|desk)\b",
    re.IGNORECASE,
)
_OCR_RE = re.compile(r"^\s*[-*]?\s*(?:ocr|on[- ]?screen\s*text)\s*:\s*(.+)$", re.IGNORECASE)


@dataclass(frozen=True)
class RefShot:
    """Single structural shot extracted from a VIDEO.md breakdown."""

    index: int
    start: float
    end: float
    duration: float
    method: str
    description: str
    ocr_text: str = ""


@dataclass(frozen=True)
class RefVideoReport:
    """Structural pacing and production-method summary of a reference video."""

    source: str
    total_duration: float
    shot_count: int
    avg_shot_duration: float
    min_shot_duration: float
    max_shot_duration: float
    methods: dict[str, int]
    shots: list[RefShot] = field(default_factory=list)
    suggested_mode: str = "paper"
    raw_markdown: str = ""


def _parse_timestamp(raw: str) -> float:
    token = raw.strip().lower().rstrip("s")
    parts = token.split(":")
    try:
        if len(parts) == 1:
            return float(parts[0])
        if len(parts) == 2:
            return int(parts[0]) * 60.0 + float(parts[1])
        if len(parts) == 3:
            return int(parts[0]) * 3600.0 + int(parts[1]) * 60.0 + float(parts[2])
    except ValueError as exc:
        raise SoctraError(f"Invalid timestamp '{raw}' in VIDEO.md.") from exc
    raise SoctraError(f"Unsupported timestamp format '{raw}' in VIDEO.md.")


def _canonical_method(raw: str) -> str:
    low = raw.strip().lower()
    if low in {"3d", "blender"}:
        return "3d"
    if low in {"whiteboard", "desk"}:
        return "desk"
    if "code" in low or "motion" in low or "screen" in low:
        return "coded"
    if "film" in low or "live" in low:
        return "filmed"
    if "ai" in low:
        return "ai"
    if "mixed" in low:
        return "mixed"
    return "unknown"


def _suggest_soctra_mode(methods: dict[str, int], avg_shot: float, raw_lower: str) -> str:
    if methods.get("3d", 0) > 0:
        return "mode3"
    if methods.get("desk", 0) > 0 or any(k in raw_lower for k in ("graph paper", "red ink", "whiteboard", "desk")):
        return "mode5"
    if any(k in raw_lower for k in ("keynote", "product reveal", "dark mode", "3d mockup", "talking head")):
        return "apple"
    if methods.get("coded", 0) >= max(methods.values(), default=0) and avg_shot > 0 and avg_shot <= 3.0:
        return "style2"
    return "paper"


def parse_video_md(content: str, *, source: str = "") -> RefVideoReport:
    """Parse a VIDEO.md shot-by-shot breakdown into pacing stats and a Soctra mode suggestion."""
    if not content or not content.strip():
        raise SoctraError("VIDEO.md content is empty.")

    shots: list[RefShot] = []
    methods: dict[str, int] = {}
    lines = content.splitlines()

    for idx, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue
        # Only parse headings, bullet lines, or markdown table rows containing a timestamp range.
        is_shot_line = (
            stripped.startswith("#")
            or stripped.startswith("-")
            or stripped.startswith("*")
            or stripped.startswith("|")
            or stripped.lower().startswith("shot ")
        )
        if not is_shot_line:
            continue
        match = _SHOT_RANGE_RE.search(stripped)
        if not match:
            continue
        start = _parse_timestamp(match.group("start"))
        end = _parse_timestamp(match.group("end"))
        if end <= start:
            continue

        # Inspect current line + up to 3 following indented/metadata lines for method & OCR.
        window_lines = [stripped]
        ocr_text = ""
        for lookahead in lines[idx + 1 : idx + 4]:
            la = lookahead.strip()
            if not la or _SHOT_RANGE_RE.search(la):
                break
            window_lines.append(la)
            ocr_match = _OCR_RE.match(la)
            if ocr_match and not ocr_text:
                ocr_text = ocr_match.group(1).strip()

        window_blob = " ".join(window_lines)
        method_match = _METHOD_RE.search(window_blob)
        method = _canonical_method(method_match.group("method")) if method_match else "unknown"
        methods[method] = methods.get(method, 0) + 1

        duration = round(end - start, 3)
        shots.append(
            RefShot(
                index=len(shots) + 1,
                start=round(start, 3),
                end=round(end, 3),
                duration=duration,
                method=method,
                description=stripped.lstrip("#-*| ").strip(),
                ocr_text=ocr_text,
            )
        )

    if not shots:
        raise SoctraError("No shot timestamp ranges found in VIDEO.md content.")

    durations = [s.duration for s in shots]
    total_duration = round(max(s.end for s in shots), 3)
    avg_shot = round(sum(durations) / len(durations), 3)
    suggested = _suggest_soctra_mode(methods, avg_shot, content.lower())

    return RefVideoReport(
        source=source,
        total_duration=total_duration,
        shot_count=len(shots),
        avg_shot_duration=avg_shot,
        min_shot_duration=round(min(durations), 3),
        max_shot_duration=round(max(durations), 3),
        methods=methods,
        shots=shots,
        suggested_mode=suggested,
        raw_markdown=content,
    )


def _resolve_rea_video_binary(binary: str | None = None) -> str:
    candidate = binary or shutil.which("rea-video")
    if not candidate:
        raise ToolMissingError(
            "rea-video is not installed on PATH. Install it in an isolated environment "
            "(e.g. uv tool install git+https://github.com/JuneYaooo/rea-video.git) or pass an "
            "existing VIDEO.md file directly to soctra analyze-ref."
        )
    return candidate


def analyze_reference_video(
    video_or_md_path: Path,
    *,
    output_dir: Path | None = None,
    binary: str | None = None,
    timeout_sec: float = 300.0,
) -> RefVideoReport:
    """Analyze a reference video via rea-video (shell=False) or parse an existing VIDEO.md offline."""
    target = Path(video_or_md_path)
    if not target.is_file():
        raise SoctraError(f"Reference file not found: {target}")

    if target.suffix.lower() == ".md":
        content = target.read_text(encoding="utf-8")
        return parse_video_md(content, source=str(target))

    if timeout_sec <= 0:
        raise SoctraError("timeout_sec must be positive.")

    bin_path = _resolve_rea_video_binary(binary)
    out_dir = Path(output_dir) if output_dir is not None else target.parent / f"{target.stem}_ref"
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [bin_path, str(target), "--output", str(out_dir)]

    try:
        proc = subprocess.run(
            cmd,
            shell=False,
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            check=False,
        )
    except FileNotFoundError as exc:
        raise ToolMissingError(f"rea-video binary not found: {bin_path}") from exc
    except subprocess.TimeoutExpired as exc:
        raise SoctraError(f"rea-video timed out after {timeout_sec:g}s on '{target.name}'.") from exc
    except OSError as exc:
        raise SoctraError(f"Failed to execute rea-video: {exc}") from exc

    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip() or f"exit code {proc.returncode}"
        raise SoctraError(f"rea-video failed: {detail[:300]}")

    video_md = out_dir / "VIDEO.md"
    if video_md.is_file():
        content = video_md.read_text(encoding="utf-8")
    elif proc.stdout.strip():
        content = proc.stdout
    else:
        raise SoctraError(f"rea-video completed but did not produce {video_md}.")

    return parse_video_md(content, source=str(target))
