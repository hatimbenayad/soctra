from __future__ import annotations

import json
import shutil
import subprocess
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from soctra.assets import resolve_scene_illustrations
from soctra.captions import classify_caption_keywords
from soctra.config import load_config
from soctra.director_3d import Cartoon3DConfig, build_cartoon3d_plan, validate_cartoon3d_plan
from soctra.models import AudioConfig, SoctraConfig, SoctraError, ToolMissingError, VoiceResult, WordTiming
from soctra.motion_check import validate_motion_rules
from soctra.sfx import load_sfx_catalogue, measure_audio_lufs, mix_video_audio, plan_sound_cues

DEFAULT_VIDEO_DIR = Path(__file__).resolve().parent.parent / "video"
VALID_SCENE_TYPES = frozenset(
    {
        "kinetic_text",
        "big_number",
        "diagram",
        "code",
        "terminal",
        "split",
        "table",
        "list",
        "icon_grid",
        "quote",
        "chart",
        # Legacy aliases kept compatible
        "popup",
        "panel",
        "stat",
    }
)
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
    icon: str | None = None
    body: list[str] = field(default_factory=list)
    code: str | None = None
    language: str | None = None
    command: str | None = None
    output: list[str] = field(default_factory=list)
    headers: list[str] = field(default_factory=list)
    rows: list[list[str]] = field(default_factory=list)
    badge: str | None = None
    steps: list[str] = field(default_factory=list)
    step_icons: list[str] = field(default_factory=list)
    stats: list[dict[str, Any]] = field(default_factory=list)
    number: float | int | None = None
    prefix: str | None = None
    suffix: str | None = None
    bars: list[dict[str, Any]] = field(default_factory=list)
    before: list[str] = field(default_factory=list)
    after: list[str] = field(default_factory=list)
    tiles: list[dict[str, str]] = field(default_factory=list)
    quote_author: str | None = None
    ghost: str | None = None
    invert: bool = False
    illustration_id: str | None = None
    illustration_animation: str | None = None
    opens_loop: str | None = None
    closes_loop: str | None = None
    reveal_word: str | None = None
    reveal_time: float | None = None
    loop_tease: str | None = None
    layout: str | None = None
    mockup: str | None = None
    screenshot: str | None = None
    sublabel: str | None = None
    compare_left: list[str] = field(default_factory=list)
    compare_right: list[str] = field(default_factory=list)
    scene3d: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "type": self.type,
            "title": self.title,
            "start": round(self.start, 3),
            "end": round(self.end, 3),
        }
        if self.icon is not None:
            payload["icon"] = self.icon
        if self.body:
            payload["body"] = self.body
        if self.code is not None:
            payload["code"] = self.code
        if self.language is not None:
            payload["language"] = self.language
        if self.command is not None:
            payload["command"] = self.command
        if self.output:
            payload["output"] = self.output
        if self.headers:
            payload["headers"] = self.headers
        if self.rows:
            payload["rows"] = self.rows
        if self.badge is not None:
            payload["badge"] = self.badge
        if self.steps:
            payload["steps"] = self.steps
        if self.step_icons:
            payload["stepIcons"] = self.step_icons
        if self.stats:
            payload["stats"] = self.stats
        if self.number is not None:
            payload["number"] = self.number
        if self.prefix is not None:
            payload["prefix"] = self.prefix
        if self.suffix is not None:
            payload["suffix"] = self.suffix
        if self.bars:
            payload["bars"] = self.bars
        if self.before:
            payload["before"] = self.before
        if self.after:
            payload["after"] = self.after
        if self.tiles:
            payload["tiles"] = self.tiles
        if self.quote_author is not None:
            payload["quoteAuthor"] = self.quote_author
        if self.ghost is not None:
            payload["ghost"] = self.ghost
        if self.invert:
            payload["invert"] = True
        if self.illustration_id is not None:
            payload["illustrationId"] = self.illustration_id
        if self.illustration_animation is not None:
            payload["illustrationAnimation"] = self.illustration_animation
        if self.opens_loop is not None:
            payload["opensLoop"] = self.opens_loop
        if self.closes_loop is not None:
            payload["closesLoop"] = self.closes_loop
        if self.reveal_word is not None:
            payload["revealWord"] = self.reveal_word
        if self.reveal_time is not None:
            payload["revealTime"] = round(self.reveal_time, 3)
        if self.loop_tease is not None:
            payload["loopTease"] = self.loop_tease
        if self.layout is not None:
            payload["layout"] = self.layout
        if self.mockup is not None:
            payload["mockup"] = self.mockup
        if self.screenshot is not None:
            payload["screenshot"] = self.screenshot
        if self.sublabel is not None:
            payload["sublabel"] = self.sublabel
        if self.compare_left:
            payload["compareLeft"] = self.compare_left
        if self.compare_right:
            payload["compareRight"] = self.compare_right
        if self.scene3d is not None:
            payload["scene3d"] = self.scene3d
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
    theme_mode: str = "paper",
    video_dir: Path | None = None,
    config: SoctraConfig | None = None,
    enforce_motion_rules: bool = True,
    illustration_family: str | None = None,
    allow_mixed_families: bool = False,
    cartoon3d: Cartoon3DConfig | None = None,
) -> Path:
    """Render a 1080x1920 Remotion video synced to Kokoro voice, keyword captions, and SFX."""
    if not scenes:
        raise SoctraError("Cannot render video with an empty scene list.")
    for idx, scene in enumerate(scenes):
        _validate_scene(idx, scene)

    if theme_mode not in {"swiss", "paper", "ember", "style2", "3d", "dark", "light"}:
        raise SoctraError(
            f"Unsupported theme_mode '{theme_mode}'. Must be 'paper', 'swiss', 'ember', 'style2', or '3d'."
        )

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
    raw_words = timing_data.get("words", [])
    word_objs = [
        WordTiming(word=str(w["word"]), start=float(w["start"]), end=float(w["end"]))
        for w in raw_words
    ]
    forced_kws = {s.reveal_word.strip() for s in scenes if s.reveal_word and s.reveal_word.strip()}
    caption_words = [cw.to_dict() for cw in classify_caption_keywords(word_objs, forced_keywords=forced_kws or None)]
    total_duration = float(timing_data.get("total_duration", voice_result.total_duration))

    resolved_cartoon3d: Cartoon3DConfig | None = cartoon3d
    if theme_mode == "3d":
        if resolved_cartoon3d is None:
            auto_cfg, auto_dirs = build_cartoon3d_plan(title=title, scenes=scenes)
            resolved_cartoon3d = auto_cfg
            for sc, d in zip(scenes, auto_dirs):
                if sc.scene3d is None:
                    sc.scene3d = d.to_dict()
        else:
            missing_dir = [sc.scene3d for sc in scenes if sc.scene3d is not None]
            if missing_dir:
                validate_cartoon3d_plan(resolved_cartoon3d, missing_dir)
            else:
                validate_cartoon3d_plan(resolved_cartoon3d, [])

    sound_events = validate_motion_rules(scenes, total_duration) if enforce_motion_rules else []

    cfg = config or load_config()
    audio_cfg: AudioConfig = cfg.audio
    active_family = illustration_family or cfg.assets.default_family
    resolved_assets = resolve_scene_illustrations(
        scenes,
        library_dir=cfg.assets.library_dir,
        active_family=active_family,
        allow_mixed_families=allow_mixed_families,
    )

    public_dir = remotion_dir / "public"
    public_dir.mkdir(parents=True, exist_ok=True)
    run_id = uuid.uuid4().hex[:8]
    staged_audio_name = f"staged_{run_id}.wav"
    staged_audio_path = public_dir / staged_audio_name
    staged_models_dir = public_dir / f"models_{run_id}"
    props_path = remotion_dir / f"staged_props_{run_id}.json"
    out_file = Path(output_path).resolve()
    out_file.parent.mkdir(parents=True, exist_ok=True)

    try:
        if audio_cfg.sfx_enabled and sound_events:
            catalogue = load_sfx_catalogue(audio_cfg.sfx_dir)
            voice_lufs = measure_audio_lufs(audio_src)
            cues = plan_sound_cues(
                sound_events,
                catalogue,
                voice_lufs=voice_lufs,
                sfx_relative_db=audio_cfg.sfx_relative_db,
                density=audio_cfg.sfx_density,
            )
            bgm = audio_cfg.bgm_path if audio_cfg.bgm_enabled else None
            mix_video_audio(audio_src, cues, word_objs, staged_audio_path, bgm_path=bgm, audio_cfg=audio_cfg)
        else:
            staged_audio_name = f"staged_{run_id}{audio_src.suffix}"
            staged_audio_path = public_dir / staged_audio_name
            shutil.copy2(audio_src, staged_audio_path)

        cartoon3d_payload: dict[str, Any] | None = None
        if resolved_cartoon3d is not None:
            cartoon3d_payload = resolved_cartoon3d.to_dict()
            for idx_c, c_dict in enumerate(cartoon3d_payload.get("characters", [])):
                glb_src = c_dict.get("glbFile")
                if glb_src:
                    src_p = Path(glb_src)
                    if src_p.is_file():
                        staged_models_dir.mkdir(parents=True, exist_ok=True)
                        dest_name = f"char_{idx_c}_{src_p.name}"
                        shutil.copy2(src_p, staged_models_dir / dest_name)
                        c_dict["glbFile"] = f"models_{run_id}/{dest_name}"
            for idx_p, p_dict in enumerate(cartoon3d_payload.get("props", [])):
                glb_src = p_dict.get("glbFile")
                if glb_src:
                    src_p = Path(glb_src)
                    if src_p.is_file():
                        staged_models_dir.mkdir(parents=True, exist_ok=True)
                        dest_name = f"prop_{idx_p}_{src_p.name}"
                        shutil.copy2(src_p, staged_models_dir / dest_name)
                        p_dict["glbFile"] = f"models_{run_id}/{dest_name}"

        props: dict[str, Any] = {
            "title": title,
            "audioFile": staged_audio_name,
            "totalDuration": total_duration,
            "themeMode": theme_mode,
            "scenes": [s.to_dict() for s in scenes],
            "words": caption_words,
            "resolvedAssets": resolved_assets,
        }
        if cartoon3d_payload is not None:
            props["cartoon3d"] = cartoon3d_payload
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
        if theme_mode == "3d":
            cmd.append("--gl=angle")
        proc = subprocess.run(cmd, cwd=str(remotion_dir), capture_output=True, text=True, check=False)
        if proc.returncode != 0 or not out_file.is_file():
            err_tail = (proc.stderr or proc.stdout or "Unknown Remotion render error").strip().splitlines()[-1]
            raise SoctraError(f"Remotion render failed: {err_tail}")
        return out_file
    finally:
        staged_audio_path.unlink(missing_ok=True)
        props_path.unlink(missing_ok=True)
        shutil.rmtree(staged_models_dir, ignore_errors=True)
