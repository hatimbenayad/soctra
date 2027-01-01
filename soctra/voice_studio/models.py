from __future__ import annotations

import time
from dataclasses import asdict, dataclass, field
from typing import Any

# Real discrete stages only. Never use percentages.
VOICE_STAGES = [
    "loading_audio",
    "transcribing",
    "aligning_words",
    "preparing_captions",
    "ready",
    "preparing_render",
    "rendering_video",
    "encoding_mp4",
    "done",
]

CAPTION_PRESETS: dict[str, dict[str, Any]] = {
    "classic": {
        "preset": "classic",
        "font_family": "Inter",
        "font_size": 54,
        "font_weight": 700,
        "text_color": "#FFFFFF",
        "highlight_color": "#FFFFFF",
        "outline_color": "#111318",
        "outline_width": 2,
        "shadow_depth": 1,
        "position": "bottom",
        "max_words_per_caption": 6,
        "background_enabled": True,
        "background_color": "#111318",
        "background_opacity": 0.62,
        "animation": "fade",
        "direction": "auto",
    },
    "bold_tiktok": {
        "preset": "bold_tiktok",
        "font_family": "Inter",
        "font_size": 62,
        "font_weight": 800,
        "text_color": "#FFFFFF",
        "highlight_color": "#FACC15",
        "outline_color": "#111318",
        "outline_width": 4,
        "shadow_depth": 2,
        "position": "bottom",
        "max_words_per_caption": 5,
        "background_enabled": False,
        "background_color": "#111318",
        "background_opacity": 0.72,
        "animation": "highlight",
        "direction": "auto",
    },
    "word_highlight": {
        "preset": "word_highlight",
        "font_family": "Inter",
        "font_size": 60,
        "font_weight": 800,
        "text_color": "#FFFFFF",
        "highlight_color": "#3B82F6",
        "outline_color": "#0B1220",
        "outline_width": 3,
        "shadow_depth": 2,
        "position": "bottom",
        "max_words_per_caption": 5,
        "background_enabled": False,
        "background_color": "#0F172A",
        "background_opacity": 0.72,
        "animation": "highlight",
        "direction": "auto",
    },
    "karaoke": {
        "preset": "karaoke",
        "font_family": "Inter",
        "font_size": 60,
        "font_weight": 800,
        "text_color": "#D1D5DB",
        "highlight_color": "#FACC15",
        "outline_color": "#111318",
        "outline_width": 3,
        "shadow_depth": 2,
        "position": "bottom",
        "max_words_per_caption": 6,
        "background_enabled": False,
        "background_color": "#111318",
        "background_opacity": 0.72,
        "animation": "karaoke",
        "direction": "auto",
    },
    "minimal_pro": {
        "preset": "minimal_pro",
        "font_family": "Instrument Serif",
        "font_size": 50,
        "font_weight": 600,
        "text_color": "#F8FAFC",
        "highlight_color": "#BFDBFE",
        "outline_color": "#111318",
        "outline_width": 1,
        "shadow_depth": 1,
        "position": "bottom",
        "max_words_per_caption": 5,
        "background_enabled": False,
        "background_color": "#111318",
        "background_opacity": 0.45,
        "animation": "fade",
        "direction": "auto",
    },
    "large_centered": {
        "preset": "large_centered",
        "font_family": "Inter",
        "font_size": 78,
        "font_weight": 900,
        "text_color": "#FFFFFF",
        "highlight_color": "#F97316",
        "outline_color": "#111318",
        "outline_width": 5,
        "shadow_depth": 3,
        "position": "center",
        "max_words_per_caption": 3,
        "background_enabled": False,
        "background_color": "#111318",
        "background_opacity": 0.72,
        "animation": "pop",
        "direction": "auto",
    },
}

BACKGROUND_GRADIENT_PRESETS: list[dict[str, Any]] = [
    {"name": "Midnight Ink", "gradient_from": "#0F172A", "gradient_to": "#1E3A8A", "gradient_angle": 160},
    {"name": "Paper Dawn", "gradient_from": "#FAFAF9", "gradient_to": "#DDE6F7", "gradient_angle": 180},
    {"name": "Slate Studio", "gradient_from": "#111318", "gradient_to": "#334155", "gradient_angle": 150},
    {"name": "Cobalt Fade", "gradient_from": "#1E3A8A", "gradient_to": "#0B1220", "gradient_angle": 165},
    {"name": "Warm Editorial", "gradient_from": "#F5F1EA", "gradient_to": "#E7DCCB", "gradient_angle": 180},
]

SOCTRA_MODES_CATALOG: list[dict[str, str]] = [
    {"id": "default", "label": "Default", "description": "Minimalist tactile motion for clear product storytelling."},
    {"id": "mode1", "label": "Mode 1", "description": "Cardless editorial motion with paper, swiss, and ember palettes."},
    {"id": "mode2", "label": "Mode 2", "description": "Swiss minimalist editorial with coral accents and floating mockups."},
    {"id": "mode3", "label": "Mode 3", "description": "Stylized 3D product explainers rendered through Blender."},
    {"id": "mode4", "label": "Mode 4", "description": "Apple-keynote style product reveals with dark contrast and spring motion."},
    {"id": "mode5", "label": "Mode 5", "description": "Editorial desk scenes with graph paper, red ink, and tactile props."},
    {"id": "mode6", "label": "Mode 6", "description": "Visual storyteller mode with Nano Banana imagery and clean overlays."},
    {"id": "mode8", "label": "Mode 8 — Voice Studio", "description": "Transform your own voice recordings into professionally captioned short-form videos."},
]


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _normalize_hex(color: str, fallback: str = "#FFFFFF") -> str:
    c = (color or "").strip()
    if c.startswith("#"):
        c = c[1:]
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6:
        return fallback
    try:
        int(c, 16)
    except ValueError:
        return fallback
    return "#" + c.upper()


@dataclass
class AudioMetadata:
    filename: str
    path: str
    size_bytes: int = 0
    duration: float = 0.0
    sample_rate: int | None = None
    channels: int | None = None
    codec: str | None = None
    format_name: str | None = None
    waveform_peaks: list[float] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "AudioMetadata":
        peaks = [float(_clamp(float(p), 0.0, 1.0)) for p in (data.get("waveform_peaks") or [])]
        return cls(
            filename=str(data.get("filename") or "audio"),
            path=str(data.get("path") or ""),
            size_bytes=max(0, int(data.get("size_bytes") or 0)),
            duration=max(0.0, float(data.get("duration") or 0.0)),
            sample_rate=int(data["sample_rate"]) if data.get("sample_rate") is not None else None,
            channels=int(data["channels"]) if data.get("channels") is not None else None,
            codec=str(data["codec"]) if data.get("codec") else None,
            format_name=str(data["format_name"]) if data.get("format_name") else None,
            waveform_peaks=peaks,
        )


@dataclass
class AlignedWord:
    text: str
    start: float
    end: float
    confidence: float | None = None

    def to_dict(self) -> dict[str, Any]:
        payload = {
            "text": self.text,
            "start": round(float(self.start), 4),
            "end": round(float(self.end), 4),
        }
        if self.confidence is not None:
            payload["confidence"] = round(float(self.confidence), 4)
        return payload

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "AlignedWord":
        start = max(0.0, float(data.get("start") or 0.0))
        end = max(start, float(data.get("end") or start))
        conf = data.get("confidence")
        return cls(
            text=str(data.get("text") or ""),
            start=start,
            end=end,
            confidence=float(conf) if conf is not None else None,
        )


@dataclass
class CaptionSegment:
    id: str
    start: float
    end: float
    text: str
    words: list[AlignedWord] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "start": round(float(self.start), 4),
            "end": round(float(self.end), 4),
            "text": self.text,
            "words": [w.to_dict() for w in self.words],
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CaptionSegment":
        start = max(0.0, float(data.get("start") or 0.0))
        end = max(start, float(data.get("end") or start))
        words = [AlignedWord.from_dict(w) for w in (data.get("words") or [])]
        return cls(
            id=str(data.get("id") or ""),
            start=start,
            end=end,
            text=str(data.get("text") or ""),
            words=words,
        )


@dataclass
class CaptionStyle:
    preset: str = "bold_tiktok"
    font_family: str = "Inter"
    font_size: int = 62
    font_weight: int = 800
    text_color: str = "#FFFFFF"
    highlight_color: str = "#FACC15"
    outline_color: str = "#111318"
    outline_width: int = 4
    shadow_depth: int = 2
    position: str = "bottom"
    max_words_per_caption: int = 5
    background_enabled: bool = False
    background_color: str = "#111318"
    background_opacity: float = 0.72
    animation: str = "highlight"
    direction: str = "auto"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_preset(cls, preset: str) -> "CaptionStyle":
        base = dict(CAPTION_PRESETS.get(preset) or CAPTION_PRESETS["bold_tiktok"])
        return cls.from_dict(base)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CaptionStyle":
        preset = str(data.get("preset") or "bold_tiktok")
        base = dict(CAPTION_PRESETS.get(preset) or CAPTION_PRESETS["bold_tiktok"])
        base.update({k: v for k, v in data.items() if v is not None})
        pos = str(base.get("position") or "bottom").lower()
        if pos not in {"top", "center", "bottom"}:
            pos = "bottom"
        anim = str(base.get("animation") or "highlight").lower()
        if anim not in {"pop", "highlight", "karaoke", "fade", "bounce", "none"}:
            anim = "highlight"
        direction = str(base.get("direction") or "auto").lower()
        if direction not in {"auto", "ltr", "rtl"}:
            direction = "auto"
        outline_raw = base.get("outline_width")
        shadow_raw = base.get("shadow_depth")
        bg_opacity_raw = base.get("background_opacity")
        return cls(
            preset=preset,
            font_family=str(base.get("font_family") or "Inter"),
            font_size=max(24, min(120, int(base.get("font_size") or 62))),
            font_weight=max(300, min(900, int(base.get("font_weight") or 800))),
            text_color=_normalize_hex(str(base.get("text_color") or "#FFFFFF"), "#FFFFFF"),
            highlight_color=_normalize_hex(str(base.get("highlight_color") or "#FACC15"), "#FACC15"),
            outline_color=_normalize_hex(str(base.get("outline_color") or "#111318"), "#111318"),
            outline_width=max(0, min(12, int(round(float(outline_raw))))) if outline_raw is not None else 4,
            shadow_depth=max(0, min(12, int(round(float(shadow_raw))))) if shadow_raw is not None else 2,
            position=pos,
            max_words_per_caption=max(1, min(14, int(base.get("max_words_per_caption") or 5))),
            background_enabled=bool(base.get("background_enabled", False)),
            background_color=_normalize_hex(str(base.get("background_color") or "#111318"), "#111318"),
            background_opacity=float(_clamp(float(bg_opacity_raw), 0.0, 1.0)) if bg_opacity_raw is not None else 0.72,
            animation=anim,
            direction=direction,
        )


@dataclass
class BackgroundSpec:
    kind: str = "gradient"
    color: str = "#0F172A"
    gradient_from: str = "#0F172A"
    gradient_to: str = "#1E3A8A"
    gradient_angle: int = 160
    media_path: str | None = None
    soctra_theme: str = "paper_grid"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "BackgroundSpec":
        kind = str(data.get("kind") or "gradient").lower()
        if kind not in {"solid", "gradient", "image", "video", "soctra_theme"}:
            kind = "gradient"
        theme = str(data.get("soctra_theme") or "paper_grid").lower()
        if theme not in {"paper_grid", "dark_navy_grid", "dark_ide", "editorial_desk"}:
            theme = "paper_grid"
        media = data.get("media_path")
        angle_raw = data.get("gradient_angle")
        gradient_angle = max(0, min(360, int(round(float(angle_raw))))) if angle_raw is not None else 160
        return cls(
            kind=kind,
            color=_normalize_hex(str(data.get("color") or "#0F172A"), "#0F172A"),
            gradient_from=_normalize_hex(str(data.get("gradient_from") or "#0F172A"), "#0F172A"),
            gradient_to=_normalize_hex(str(data.get("gradient_to") or "#1E3A8A"), "#1E3A8A"),
            gradient_angle=gradient_angle,
            media_path=str(media) if media else None,
            soctra_theme=theme,
        )


@dataclass
class VoiceStudioProject:
    project_id: str
    audio: AudioMetadata
    language: str = "auto"
    detected_language: str | None = None
    rtl: bool = False
    model_size: str = "small"
    vad_filter: bool = True
    alignment_engine: str | None = None
    alignment_warning: str | None = None
    segments: list[CaptionSegment] = field(default_factory=list)
    words: list[AlignedWord] = field(default_factory=list)
    style: CaptionStyle = field(default_factory=CaptionStyle)
    background: BackgroundSpec = field(default_factory=BackgroundSpec)
    output_video_path: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "project_id": self.project_id,
            "audio": self.audio.to_dict(),
            "language": self.language,
            "detected_language": self.detected_language,
            "rtl": self.rtl,
            "model_size": self.model_size,
            "vad_filter": self.vad_filter,
            "alignment_engine": self.alignment_engine,
            "alignment_warning": self.alignment_warning,
            "segments": [s.to_dict() for s in self.segments],
            "words": [w.to_dict() for w in self.words],
            "style": self.style.to_dict(),
            "background": self.background.to_dict(),
            "output_video_path": self.output_video_path,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "VoiceStudioProject":
        return cls(
            project_id=str(data.get("project_id") or ""),
            audio=AudioMetadata.from_dict(data.get("audio") or {}),
            language=str(data.get("language") or "auto"),
            detected_language=str(data["detected_language"]) if data.get("detected_language") else None,
            rtl=bool(data.get("rtl", False)),
            model_size=str(data.get("model_size") or "small"),
            vad_filter=bool(data.get("vad_filter", True)),
            alignment_engine=str(data["alignment_engine"]) if data.get("alignment_engine") else None,
            alignment_warning=str(data["alignment_warning"]) if data.get("alignment_warning") else None,
            segments=[CaptionSegment.from_dict(s) for s in (data.get("segments") or [])],
            words=[AlignedWord.from_dict(w) for w in (data.get("words") or [])],
            style=CaptionStyle.from_dict(data.get("style") or {}),
            background=BackgroundSpec.from_dict(data.get("background") or {}),
            output_video_path=str(data["output_video_path"]) if data.get("output_video_path") else None,
        )


@dataclass
class VoiceJobStatus:
    job_id: str
    project_id: str
    kind: str
    stage: str
    message: str
    done: bool = False
    error: str | None = None
    result_path: str | None = None
    updated_at: float = field(default_factory=lambda: time.time())

    def to_dict(self) -> dict[str, Any]:
        return {
            "job_id": self.job_id,
            "project_id": self.project_id,
            "kind": self.kind,
            "stage": self.stage,
            "message": self.message,
            "done": self.done,
            "error": self.error,
            "result_path": self.result_path,
            "updated_at": self.updated_at,
        }
