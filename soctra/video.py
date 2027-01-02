from __future__ import annotations

import json
import shutil
import subprocess
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from soctra.assets import resolve_scene_illustrations
from soctra.audio_envelope import compute_audio_envelope, resolve_scene_payload_anchors
from soctra.avatar import load_avatar_meta
from soctra.captions import classify_caption_keywords
from soctra.config import load_config
from soctra.models import AudioConfig, SoctraConfig, SoctraError, ToolMissingError, VoiceResult, WordTiming
from soctra.motion_check import validate_motion_rules
from soctra.sfx import load_sfx_catalogue, measure_audio_lufs, mix_video_audio, plan_sound_cues

DEFAULT_VIDEO_DIR = Path(__file__).resolve().parent.parent / "video"
VALID_SCENE_TYPES = frozenset(
    {
        "kinetic_text",
        "big_number",
        "diagram",
        "split",
        "stat",
        # Mode 5 (Editorial Desk / Paper Whiteboard) templates
        "desk_strike_swap",
        "desk_repo_card",
        "desk_monitor",
        "desk_terminal_install",
        "desk_torn_paper",
        "desk_key_card",
        "desk_fallback_diagram",
        "desk_social_cta",
        # Mode 6 (Nano Banana Visual Storyteller) templates
        "visual_hero",
        "visual_spotlight",
        "visual_stat",
        "visual_compare",
        "visual_gallery",
        "visual_cta",
        # Mode 7 (Creator / Hybrid Waist-Up Presenter) templates
        "creator_meme_hook",
        "creator_title_bumper",
        "creator_ui_zoom",
        "creator_code_walkthrough",
        "creator_file_tree",
        "creator_split_reaction",
        "creator_outro_cta",
        # Default (Minimalist Tactile Motion) templates
        "default_phone_scroll",
        "default_window_click",
        "default_cartridge",
        "default_command_palette",
        "default_url_extract",
        "default_grid_scan",
        "default_profile_stack",
        "default_message_compose",
        "default_copy_send",
        "default_cta_tiles",
        # Mode 8 (Voice Studio) caption scene
        "voice_studio_caption",
        # Composable generative motion scene (atomic primitives + declarative motion tracks)
        "custom_motion",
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
    callouts: list[dict[str, str]] = field(default_factory=list)
    accent_color: str | None = None
    visual_kind: str | None = None
    screen_kind: str | None = None
    ink_markup: str | None = None
    desk_meta: dict[str, Any] = field(default_factory=dict)
    image_path: str | Path | None = None
    image_mode: str | None = None
    avatar_pose: str | None = None
    avatar_scale: float | None = None
    media_path: str | Path | None = None
    stamp_text: str | None = None
    highlight_lines: list[int] = field(default_factory=list)
    insert_lines: list[dict[str, Any]] = field(default_factory=list)
    code_annotations: list[dict[str, Any]] = field(default_factory=list)
    part_badge: str | None = None
    layers: list[dict[str, Any]] = field(default_factory=list)
    depth_map_path: str | Path | None = None
    camera_focus: dict[str, Any] | None = None
    motion_tracks: list[dict[str, Any]] = field(default_factory=list)
    trigger_word: str | None = None
    custom_id: str | None = None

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
        if self.callouts:
            payload["callouts"] = self.callouts
        if self.accent_color is not None:
            payload["accentColor"] = self.accent_color
        if self.visual_kind is not None:
            payload["visualKind"] = self.visual_kind
        if self.screen_kind is not None:
            payload["screenKind"] = self.screen_kind
        if self.ink_markup is not None:
            payload["inkMarkup"] = self.ink_markup
        if self.desk_meta:
            payload["deskMeta"] = self.desk_meta
        if self.image_path is not None:
            payload["imagePath"] = str(self.image_path)
        if self.image_mode is not None:
            payload["imageMode"] = self.image_mode
        if self.avatar_pose is not None:
            payload["avatarPose"] = self.avatar_pose
        if self.avatar_scale is not None:
            payload["avatarScale"] = self.avatar_scale
        if self.media_path is not None:
            payload["mediaPath"] = str(self.media_path)
        if self.stamp_text is not None:
            payload["stampText"] = self.stamp_text
        if self.highlight_lines:
            payload["highlightLines"] = self.highlight_lines
        if self.insert_lines:
            payload["insertLines"] = self.insert_lines
        if self.code_annotations:
            payload["codeAnnotations"] = self.code_annotations
        if self.part_badge is not None:
            payload["partBadge"] = self.part_badge
        if self.layers:
            payload["layers"] = [dict(layer) for layer in self.layers]
        if self.depth_map_path is not None:
            payload["depthMapPath"] = str(self.depth_map_path)
        if self.camera_focus is not None:
            payload["cameraFocus"] = dict(self.camera_focus)
        if self.motion_tracks:
            payload["motionTracks"] = [dict(tr) for tr in self.motion_tracks]
        if self.trigger_word is not None:
            payload["triggerWord"] = self.trigger_word
        if self.custom_id is not None:
            payload["customId"] = self.custom_id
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
    theme_mode: str = "default",
    video_dir: Path | None = None,
    config: SoctraConfig | None = None,
    enforce_motion_rules: bool = True,
    illustration_family: str | None = None,
    allow_mixed_families: bool = False,
    fps: int | None = None,
    presenter_image: Path | None = None,
    voice_studio_config: dict[str, Any] | None = None,
    avatar_bodies_image: Path | None = None,
    avatar_emotions_image: Path | None = None,
) -> Path:
    """Render a 1080x1920 Remotion video synced to Kokoro voice, keyword captions, and SFX."""
    if not scenes:
        raise SoctraError("Cannot render video with an empty scene list.")
    for idx, scene in enumerate(scenes):
        _validate_scene(idx, scene)

    if theme_mode not in {
        "default",
        "style2",
        "mode5",
        "desk",
        "mode6",
        "visual",
        "nanobanana",
        "mode7",
        "creator",
        "mode8",
        "voice_studio",
    }:
        raise SoctraError(
            f"Unsupported theme_mode '{theme_mode}'. "
            "Must be 'default', 'style2', 'mode5', 'mode6', 'mode7', or 'mode8'."
        )
    if fps is not None and fps not in {30, 60}:
        raise SoctraError(f"Unsupported fps '{fps}'. Must be 30 or 60.")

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

    creator_mode = theme_mode in {"mode7", "creator"}
    motion_profile = "voice_studio" if theme_mode in {"mode8", "voice_studio"} else "default"
    sound_events = (
        validate_motion_rules(scenes, total_duration, motion_profile=motion_profile)
        if enforce_motion_rules
        else []
    )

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
    staged_presenter_name: str | None = None
    staged_presenter_path: Path | None = None
    staged_bodies_name: str | None = None
    staged_bodies_path: Path | None = None
    staged_emotions_name: str | None = None
    staged_emotions_path: Path | None = None
    staged_scene_images: list[Path] = []
    props_path = remotion_dir / f"staged_props_{run_id}.json"
    out_file = Path(output_path).resolve()
    out_file.parent.mkdir(parents=True, exist_ok=True)

    try:
        if presenter_image is not None:
            src_pres = Path(presenter_image)
            if not src_pres.is_file():
                raise SoctraError(f"Presenter avatar image not found: {src_pres}")
            staged_presenter_name = f"staged_pres_{run_id}{src_pres.suffix}"
            staged_presenter_path = public_dir / staged_presenter_name
            shutil.copy2(src_pres, staged_presenter_path)
            avatar_cols, avatar_rows = load_avatar_meta(src_pres)
        else:
            avatar_cols, avatar_rows = (1, 1)

        if avatar_bodies_image is not None:
            src_bodies = Path(avatar_bodies_image)
            if not src_bodies.is_file():
                raise SoctraError(f"Avatar bodies image not found: {src_bodies}")
            staged_bodies_name = f"staged_bodies_{run_id}{src_bodies.suffix}"
            staged_bodies_path = public_dir / staged_bodies_name
            shutil.copy2(src_bodies, staged_bodies_path)
            bodies_cols, bodies_rows = load_avatar_meta(src_bodies)
        else:
            bodies_cols, bodies_rows = (1, 1)

        if avatar_emotions_image is not None:
            src_emotions = Path(avatar_emotions_image)
            if not src_emotions.is_file():
                raise SoctraError(f"Avatar emotions image not found: {src_emotions}")
            staged_emotions_name = f"staged_emotions_{run_id}{src_emotions.suffix}"
            staged_emotions_path = public_dir / staged_emotions_name
            shutil.copy2(src_emotions, staged_emotions_path)
            emotions_cols, emotions_rows = load_avatar_meta(src_emotions)
        else:
            emotions_cols, emotions_rows = (1, 1)

        if audio_cfg.sfx_enabled and sound_events:
            catalogue = load_sfx_catalogue(audio_cfg.sfx_dir)
            voice_lufs = measure_audio_lufs(audio_src)
            if theme_mode in {"mode5", "desk"}:
                sfx_profile = "desk"
                eff_rel_db = audio_cfg.sfx_relative_db
                eff_density = audio_cfg.sfx_density
            elif creator_mode:
                sfx_profile = "creator"
                eff_rel_db = audio_cfg.sfx_relative_db
                eff_density = audio_cfg.sfx_density
            else:
                sfx_profile = "default"
                eff_rel_db = audio_cfg.sfx_relative_db
                eff_density = audio_cfg.sfx_density
            cues = plan_sound_cues(
                sound_events,
                catalogue,
                voice_lufs=voice_lufs,
                sfx_relative_db=eff_rel_db,
                density=eff_density,
                profile=sfx_profile,
            )
            bgm = audio_cfg.bgm_path if audio_cfg.bgm_enabled else None
            mix_video_audio(audio_src, cues, word_objs, staged_audio_path, bgm_path=bgm, audio_cfg=audio_cfg)
        else:
            staged_audio_name = f"staged_{run_id}{audio_src.suffix}"
            staged_audio_path = public_dir / staged_audio_name
            shutil.copy2(audio_src, staged_audio_path)

        serialized_scenes: list[dict[str, Any]] = []
        for idx, s in enumerate(scenes):
            payload = resolve_scene_payload_anchors(
                s.to_dict(),
                word_objs,
                scene_start=s.start,
                scene_end=s.end,
            )
            if s.image_path is not None:
                raw_img = str(s.image_path)
                if raw_img.startswith(("http://", "https://", "data:")):
                    payload["imagePath"] = raw_img
                else:
                    src_img = Path(raw_img)
                    if not src_img.is_file():
                        raise SoctraError(f"Scene {idx + 1} image file not found: {src_img}")
                    staged_img_name = f"staged_img_{run_id}_{idx}{src_img.suffix}"
                    staged_img_path = public_dir / staged_img_name
                    shutil.copy2(src_img, staged_img_path)
                    staged_scene_images.append(staged_img_path)
                    payload["imagePath"] = staged_img_name
            if s.depth_map_path is not None:
                raw_depth = str(s.depth_map_path)
                if raw_depth.startswith(("http://", "https://", "data:")):
                    payload["depthMapPath"] = raw_depth
                else:
                    src_depth = Path(raw_depth)
                    if not src_depth.is_file():
                        raise SoctraError(f"Scene {idx + 1} depth map file not found: {src_depth}")
                    staged_depth_name = f"staged_depth_{run_id}_{idx}{src_depth.suffix}"
                    staged_depth_path = public_dir / staged_depth_name
                    shutil.copy2(src_depth, staged_depth_path)
                    staged_scene_images.append(staged_depth_path)
                    payload["depthMapPath"] = staged_depth_name
            if s.layers:
                staged_layers: list[dict[str, Any]] = []
                for l_idx, layer in enumerate(s.layers):
                    layer_copy = dict(layer)
                    raw_lp = layer_copy.get("path")
                    if raw_lp and not str(raw_lp).startswith(("http://", "https://", "data:")):
                        src_layer = Path(str(raw_lp))
                        if not src_layer.is_file():
                            raise SoctraError(f"Scene {idx + 1} layer {l_idx + 1} file not found: {src_layer}")
                        staged_layer_name = f"staged_layer_{run_id}_{idx}_{l_idx}{src_layer.suffix}"
                        staged_layer_path = public_dir / staged_layer_name
                        shutil.copy2(src_layer, staged_layer_path)
                        staged_scene_images.append(staged_layer_path)
                        layer_copy["path"] = staged_layer_name
                    staged_layers.append(layer_copy)
                payload["layers"] = staged_layers
            if s.media_path is not None:
                raw_media = str(s.media_path)
                if raw_media.startswith(("http://", "https://", "data:")):
                    payload["mediaPath"] = raw_media
                else:
                    src_media = Path(raw_media)
                    if not src_media.is_file():
                        raise SoctraError(f"Scene {idx + 1} media file not found: {src_media}")
                    staged_media_name = f"staged_media_{run_id}_{idx}{src_media.suffix}"
                    staged_media_path = public_dir / staged_media_name
                    shutil.copy2(src_media, staged_media_path)
                    staged_scene_images.append(staged_media_path)
                    payload["mediaPath"] = staged_media_name
            serialized_scenes.append(payload)

        effective_fps = fps if fps in {30, 60} else 30
        audio_envelope = compute_audio_envelope(
            audio_src,
            fps=effective_fps,
            total_duration=total_duration,
        )

        props: dict[str, Any] = {
            "title": title,
            "audioFile": staged_audio_name,
            "totalDuration": total_duration,
            "themeMode": theme_mode,
            "scenes": serialized_scenes,
            "words": caption_words,
            "resolvedAssets": resolved_assets,
        }
        if audio_envelope:
            props["audioEnvelope"] = audio_envelope
        if fps is not None:
            props["fps"] = fps
        if staged_presenter_name is not None:
            props["presenterImage"] = staged_presenter_name
            if avatar_cols > 1 or avatar_rows > 1:
                props["avatarCols"] = avatar_cols
                props["avatarRows"] = avatar_rows
        if staged_bodies_name is not None:
            props["avatarBodiesImage"] = staged_bodies_name
            if bodies_cols > 1 or bodies_rows > 1:
                props["avatarBodiesCols"] = bodies_cols
                props["avatarBodiesRows"] = bodies_rows
        if staged_emotions_name is not None:
            props["avatarEmotionsImage"] = staged_emotions_name
            if emotions_cols > 1 or emotions_rows > 1:
                props["avatarEmotionsCols"] = emotions_cols
                props["avatarEmotionsRows"] = emotions_rows
        if voice_studio_config is not None:
            props["voiceStudio"] = voice_studio_config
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
        if staged_presenter_path is not None:
            staged_presenter_path.unlink(missing_ok=True)
        if staged_bodies_path is not None:
            staged_bodies_path.unlink(missing_ok=True)
        if staged_emotions_path is not None:
            staged_emotions_path.unlink(missing_ok=True)
        for img_path in staged_scene_images:
            img_path.unlink(missing_ok=True)
        props_path.unlink(missing_ok=True)
