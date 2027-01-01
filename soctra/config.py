from __future__ import annotations

import tomllib
from pathlib import Path
from typing import Any

from soctra.models import (
    VALID_MODEL_SIZES,
    AssetsConfig,
    AudioConfig,
    AvatarConfig,
    BlenderConfig,
    ConfigError,
    LoopsConfig,
    PublishConfig,
    ResearchConfig,
    SoctraConfig,
    VoiceConfig,
)

_PATH_FIELDS = ("cookies_file", "cache_dir", "output_dir", "temp_dir")


def load_config(
    config_path: Path | str | None = None,
    overrides: dict[str, Any] | None = None,
) -> SoctraConfig:
    """Load SoctraConfig from a TOML file (default: ./soctra.toml if present) and apply overrides."""
    raw: dict[str, Any] = {}

    resolved_path: Path | None = None
    if config_path is not None:
        resolved_path = Path(config_path)
        if not resolved_path.is_file():
            raise ConfigError(f"Config file not found: {resolved_path}")
    else:
        default_path = Path("soctra.toml")
        if default_path.is_file():
            resolved_path = default_path

    if resolved_path is not None:
        try:
            with resolved_path.open("rb") as f:
                raw = tomllib.load(f)
        except tomllib.TOMLDecodeError as exc:
            raise ConfigError(f"Invalid TOML in {resolved_path}: {exc}") from exc
        except OSError as exc:
            raise ConfigError(f"Could not read config file {resolved_path}: {exc}") from exc

    if overrides:
        for key, value in overrides.items():
            if value is not None:
                raw[key] = value

    cfg = SoctraConfig()
    valid_fields = set(SoctraConfig.__dataclass_fields__.keys())
    for key, value in raw.items():
        if key not in valid_fields:
            raise ConfigError(f"Unknown config option '{key}' in {resolved_path or 'overrides'}.")
        if key == "research":
            if not isinstance(value, dict):
                raise ConfigError("Config section [research] must be a table.")
            valid_research = set(ResearchConfig.__dataclass_fields__.keys())
            for rk, rv in value.items():
                if rk not in valid_research:
                    raise ConfigError(f"Unknown option '{rk}' in [research].")
                setattr(cfg.research, rk, rv)
            continue
        if key == "voice":
            if not isinstance(value, dict):
                raise ConfigError("Config section [voice] must be a table.")
            valid_voice = set(VoiceConfig.__dataclass_fields__.keys())
            for vk, vv in value.items():
                if vk not in valid_voice:
                    raise ConfigError(f"Unknown option '{vk}' in [voice].")
                setattr(cfg.voice, vk, vv)
            continue
        if key == "blender":
            if not isinstance(value, dict):
                raise ConfigError("Config section [blender] must be a table.")
            valid_blender = set(BlenderConfig.__dataclass_fields__.keys())
            for bk, bv in value.items():
                if bk not in valid_blender:
                    raise ConfigError(f"Unknown option '{bk}' in [blender].")
                if bk == "render_dir" and bv is not None:
                    bv = Path(bv)
                setattr(cfg.blender, bk, bv)
            continue
        if key == "audio":
            if not isinstance(value, dict):
                raise ConfigError("Config section [audio] must be a table.")
            valid_audio = set(AudioConfig.__dataclass_fields__.keys())
            for ak, av in value.items():
                if ak not in valid_audio:
                    raise ConfigError(f"Unknown option '{ak}' in [audio].")
                if ak in {"sfx_dir", "bgm_path"} and av is not None:
                    av = Path(av)
                setattr(cfg.audio, ak, av)
            continue
        if key == "assets":
            if not isinstance(value, dict):
                raise ConfigError("Config section [assets] must be a table.")
            valid_assets = set(AssetsConfig.__dataclass_fields__.keys())
            for xk, xv in value.items():
                if xk not in valid_assets:
                    raise ConfigError(f"Unknown option '{xk}' in [assets].")
                if xk in {"library_dir", "missing_log"} and xv is not None:
                    xv = Path(xv)
                setattr(cfg.assets, xk, xv)
            continue
        if key == "loops":
            if not isinstance(value, dict):
                raise ConfigError("Config section [loops] must be a table.")
            valid_loops = set(LoopsConfig.__dataclass_fields__.keys())
            for lk, lv in value.items():
                if lk not in valid_loops:
                    raise ConfigError(f"Unknown option '{lk}' in [loops].")
                setattr(cfg.loops, lk, lv)
            continue
        if key == "publish":
            if not isinstance(value, dict):
                raise ConfigError("Config section [publish] must be a table.")
            valid_publish = set(PublishConfig.__dataclass_fields__.keys())
            for pk, pv in value.items():
                if pk not in valid_publish:
                    raise ConfigError(f"Unknown option '{pk}' in [publish].")
                if pk in {"ledger_path", "browser_profile_dir"} and pv is not None:
                    pv = Path(pv)
                setattr(cfg.publish, pk, pv)
            continue
        if key == "avatar":
            if not isinstance(value, dict):
                raise ConfigError("Config section [avatar] must be a table.")
            valid_avatar = set(AvatarConfig.__dataclass_fields__.keys())
            for avk, avv in value.items():
                if avk not in valid_avatar:
                    raise ConfigError(f"Unknown option '{avk}' in [avatar].")
                if avk in {"image", "bodies_image", "emotions_image"} and avv is not None:
                    avv = Path(avv)
                setattr(cfg.avatar, avk, avv)
            continue
        if key in _PATH_FIELDS and value is not None:
            value = Path(value)
        setattr(cfg, key, value)

    _validate_config(cfg)
    return cfg


def _validate_config(cfg: SoctraConfig) -> None:
    if not isinstance(cfg.model_size, str) or cfg.model_size not in VALID_MODEL_SIZES:
        valid = ", ".join(sorted(VALID_MODEL_SIZES))
        raise ConfigError(f"Invalid model_size '{cfg.model_size}'. Valid options: {valid}.")

    if cfg.language is not None:
        if not isinstance(cfg.language, str) or not cfg.language.strip():
            raise ConfigError("Invalid 'language' setting: must be a non-empty language code (e.g. 'en') or omitted.")
        cfg.language = cfg.language.strip()

    if cfg.cookies_file is not None and not cfg.cookies_file.is_file():
        raise ConfigError(
            f"Configured cookies_file does not exist: {cfg.cookies_file}. "
            "Provide a valid Netscape-format cookies file or remove the setting."
        )

    if not isinstance(cfg.research.max_reels_per_session, int) or cfg.research.max_reels_per_session <= 0:
        raise ConfigError("Invalid [research].max_reels_per_session: must be a positive integer.")
    if not isinstance(cfg.research.max_sessions_per_day, int) or cfg.research.max_sessions_per_day <= 0:
        raise ConfigError("Invalid [research].max_sessions_per_day: must be a positive integer.")

    if not isinstance(cfg.voice.lang, str) or not cfg.voice.lang.strip():
        raise ConfigError("Invalid [voice].lang: must be a non-empty language code (e.g. 'a' or 'en-us').")
    if not isinstance(cfg.voice.name, str) or not cfg.voice.name.strip():
        raise ConfigError("Invalid [voice].name: must be a non-empty voice name (e.g. 'af_heart').")
    if not isinstance(cfg.voice.speed, (int, float)) or not (0.5 <= float(cfg.voice.speed) <= 2.0):
        raise ConfigError("Invalid [voice].speed: must be between 0.5 and 2.0.")
    cfg.voice.speed = float(cfg.voice.speed)

    if not isinstance(cfg.blender.width, int) or cfg.blender.width <= 0:
        raise ConfigError("Invalid [blender].width: must be a positive integer.")
    if not isinstance(cfg.blender.height, int) or cfg.blender.height <= 0:
        raise ConfigError("Invalid [blender].height: must be a positive integer.")
    if not isinstance(cfg.blender.fps, int) or cfg.blender.fps <= 0:
        raise ConfigError("Invalid [blender].fps: must be a positive integer.")

    if cfg.audio.sfx_density not in {"low", "medium", "high"}:
        raise ConfigError("Invalid [audio].sfx_density: must be 'low', 'medium', or 'high'.")
    if float(cfg.audio.sfx_relative_db) > -2.0:
        raise ConfigError("Invalid [audio].sfx_relative_db: must be <= -2.0 dB so SFX stay below voice.")
    if float(cfg.audio.bgm_relative_db) > -6.0:
        raise ConfigError("Invalid [audio].bgm_relative_db: must be <= -6.0 dB so music stays quiet.")
    if cfg.audio.bgm_enabled and (cfg.audio.bgm_path is None or not cfg.audio.bgm_path.is_file()):
        raise ConfigError("Invalid [audio]: bgm_enabled=true requires an existing bgm_path.")
    if not isinstance(cfg.assets.default_family, str) or not cfg.assets.default_family.strip():
        raise ConfigError("Invalid [assets].default_family: must be a non-empty family name.")
    cfg.assets.default_family = cfg.assets.default_family.strip()
    if not isinstance(cfg.loops.series_teaser, bool):
        raise ConfigError("Invalid [loops].series_teaser: must be true or false.")
    if not isinstance(cfg.loops.pause_ms, int) or not (0 <= cfg.loops.pause_ms <= 1000):
        raise ConfigError("Invalid [loops].pause_ms: must be an integer between 0 and 1000.")
    if not isinstance(cfg.loops.max_open_gap, int) or not (1 <= cfg.loops.max_open_gap <= 2):
        raise ConfigError("Invalid [loops].max_open_gap: must be 1 or 2.")

    if not isinstance(cfg.publish.draft_only, bool):
        raise ConfigError("Invalid [publish].draft_only: must be true or false.")
    if not isinstance(cfg.publish.max_posts_per_day, int) or cfg.publish.max_posts_per_day <= 0:
        raise ConfigError("Invalid [publish].max_posts_per_day: must be a positive integer.")
    if not isinstance(cfg.publish.min_jitter_sec, int) or cfg.publish.min_jitter_sec < 0:
        raise ConfigError("Invalid [publish].min_jitter_sec: must be a non-negative integer.")
    if not isinstance(cfg.publish.max_jitter_sec, int) or cfg.publish.max_jitter_sec < cfg.publish.min_jitter_sec:
        raise ConfigError("Invalid [publish].max_jitter_sec: must be >= min_jitter_sec.")
    if cfg.publish.tiktok_driver not in {"api_draft", "browser_stage"}:
        raise ConfigError("Invalid [publish].tiktok_driver: must be 'api_draft' or 'browser_stage'.")
    if cfg.publish.ig_driver not in {"graph_dev", "browser_stage"}:
        raise ConfigError("Invalid [publish].ig_driver: must be 'graph_dev' or 'browser_stage'.")
    if cfg.publish.x_driver not in {"browser_stage", "api_v2"}:
        raise ConfigError("Invalid [publish].x_driver: must be 'browser_stage' or 'api_v2'.")
    if cfg.publish.reddit_driver not in {"browser_stage", "praw"}:
        raise ConfigError("Invalid [publish].reddit_driver: must be 'browser_stage' or 'praw'.")

    if not isinstance(cfg.avatar.enabled, bool):
        raise ConfigError("Invalid [avatar].enabled: must be true or false.")
    if not isinstance(cfg.avatar.cols, int) or cfg.avatar.cols < 1:
        raise ConfigError("Invalid [avatar].cols: must be an integer >= 1.")
    if not isinstance(cfg.avatar.rows, int) or cfg.avatar.rows < 1:
        raise ConfigError("Invalid [avatar].rows: must be an integer >= 1.")
    for field_name in ("bodies_cols", "bodies_rows", "emotions_cols", "emotions_rows"):
        val = getattr(cfg.avatar, field_name)
        if isinstance(val, bool) or not isinstance(val, int) or val < 1:
            raise ConfigError(f"Invalid [avatar].{field_name}: must be an integer >= 1.")
    border_val = cfg.avatar.sticker_border_px
    if isinstance(border_val, bool) or not isinstance(border_val, int) or border_val < 0:
        raise ConfigError("Invalid [avatar].sticker_border_px: must be an integer >= 0.")
