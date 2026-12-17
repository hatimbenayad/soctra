from __future__ import annotations

import json
import shutil
import subprocess
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from soctra.models import SoctraError, ToolMissingError, VoiceResult

DEFAULT_VIDEO_DIR = Path(__file__).resolve().parent.parent / "video"
VALID_SCENE_TYPES = frozenset({"panel", "code", "table", "popup", "diagram", "stat"})
MIN_DIAGRAM_STEPS = 2
MAX_DIAGRAM_STEPS = 6
MAX_STATS = 5


@dataclass
class SceneSpec:
    """Visual scene synchronized to a start/end window in seconds."""

    type: str
    title: str
    start: float
    end: float
    body: list[str] = field(default_factory=list)
    code: str | None = None
    language: str | None = None
    headers: list[str] = field(default_factory=list)
    rows: list[list[str]] = field(default_factory=list)
    badge: str | None = None
    steps: list[str] = field(default_factory=list)
    stats: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "type": self.type,
            "title": self.title,
            "start": round(self.start, 3),
            "end": round(self.end, 3),
        }
        if self.body:
            payload["body"] = self.body
        if self.code is not None:
            payload["code"] = self.code
        if self.language is not None:
            payload["language"] = self.language
        if self.headers:
            payload["headers"] = self.headers
        if self.rows:
            payload["rows"] = self.rows
        if self.badge is not None:
            payload["badge"] = self.badge
        if self.steps:
            payload["steps"] = self.steps
        if self.stats:
            payload["stats"] = self.stats
        return payload


def _validate_scene(index: int, scene: SceneSpec) -> None:
    """Raise a plain-language SoctraError when a scene cannot be rendered."""
    label = f"Scene {index + 1} ('{scene.title}')"
    if scene.type not in VALID_SCENE_TYPES:
        raise SoctraError(f"Unsupported scene type '{scene.type}'. Must be one of {sorted(VALID_SCENE_TYPES)}.")

    if scene.type == "diagram":
        steps = [s for s in scene.steps if isinstance(s, str) and s.strip()]
        if len(steps) != len(scene.steps) or not (MIN_DIAGRAM_STEPS <= len(steps) <= MAX_DIAGRAM_STEPS):
            raise SoctraError(
                f"{label}: a diagram needs {MIN_DIAGRAM_STEPS}-{MAX_DIAGRAM_STEPS} non-empty steps."
            )

    if scene.type == "stat":
        if not (1 <= len(scene.stats) <= MAX_STATS):
            raise SoctraError(f"{label}: a stat scene needs 1-{MAX_STATS} stats.")
        for stat in scene.stats:
            value = stat.get("value") if isinstance(stat, dict) else None
            is_number = isinstance(value, (int, float)) and not isinstance(value, bool)
            if not is_number or not str(stat.get("label", "")).strip():
                raise SoctraError(f"{label}: every stat needs a non-empty 'label' and a numeric 'value'.")


def render_video(
    scenes: list[SceneSpec],
    voice_result: VoiceResult,
    output_path: Path,
    title: str = "Soctra",
    theme_mode: str = "dark",
    video_dir: Path | None = None,
) -> Path:
    """Render a 1080x1920 Remotion video synced to Kokoro voice audio and word timings."""
    if not scenes:
        raise SoctraError("Cannot render video with an empty scene list.")
    for idx, scene in enumerate(scenes):
        _validate_scene(idx, scene)

    if theme_mode not in {"dark", "light"}:
        raise SoctraError(f"Unsupported theme_mode '{theme_mode}'. Must be 'dark' or 'light'.")

    audio_src = Path(voice_result.audio_path)
    timing_src = Path(voice_result.timing_json_path)
    if not audio_src.is_file():
        raise SoctraError(f"Voiceover audio file not found: {audio_src}")
    if not timing_src.is_file():
        raise SoctraError(f"Voiceover timing file not found: {timing_src}")

    npx_cmd = shutil.which("npx")
    if npx_cmd is None or shutil.which("node") is None:
        raise ToolMissingError("Node.js and npx are required to render Remotion videos. Install Node.js 20+.")

    remotion_dir = Path(video_dir) if video_dir is not None else DEFAULT_VIDEO_DIR
    if not (remotion_dir / "node_modules").is_dir():
        raise ToolMissingError(
            f"Remotion dependencies are not installed in '{remotion_dir}'. "
            f"Run: cd {remotion_dir} && npm install"
        )

    timing_data = json.loads(timing_src.read_text(encoding="utf-8"))
    words = timing_data.get("words", [])
    total_duration = float(timing_data.get("total_duration", voice_result.total_duration))

    public_dir = remotion_dir / "public"
    public_dir.mkdir(parents=True, exist_ok=True)
    run_id = uuid.uuid4().hex[:8]
    staged_audio_name = f"staged_{run_id}{audio_src.suffix}"
    staged_audio_path = public_dir / staged_audio_name
    props_path = remotion_dir / f"staged_props_{run_id}.json"
    out_file = Path(output_path).resolve()
    out_file.parent.mkdir(parents=True, exist_ok=True)

    try:
        shutil.copy2(audio_src, staged_audio_path)
        props = {
            "title": title,
            "audioFile": staged_audio_name,
            "totalDuration": total_duration,
            "themeMode": theme_mode,
            "scenes": [s.to_dict() for s in scenes],
            "words": words,
        }
        props_path.write_text(json.dumps(props, indent=2, ensure_ascii=False), encoding="utf-8")

        cmd = [
            npx_cmd,
            "remotion",
            "render",
            "src/index.ts",
            "ExplainerVideo",
            str(out_file),
            f"--props={props_path}",
        ]
        proc = subprocess.run(cmd, cwd=str(remotion_dir), capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out_file.is_file():
            err_tail = (proc.stderr or proc.stdout or "Unknown Remotion render error").strip().splitlines()[-1]
            raise SoctraError(f"Remotion render failed: {err_tail}")
        return out_file
    finally:
        staged_audio_path.unlink(missing_ok=True)
        props_path.unlink(missing_ok=True)
