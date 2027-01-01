from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


class SoctraError(Exception):
    """Base plain-language exception for all Soctra errors."""


class ConfigError(SoctraError):
    """Raised when configuration is invalid or unreadable."""


class UnsupportedURLError(SoctraError):
    """Raised when a URL is not a supported video link."""


class PrivateVideoError(SoctraError):
    """Raised when a video belongs to a private account or is restricted."""


class VideoNotFoundError(SoctraError):
    """Raised when a video is deleted, removed, or unavailable."""


class CookiesRequiredError(SoctraError):
    """Raised when a public video requires cookies/authentication to access."""


class NoSpeechError(SoctraError):
    """Raised when a video contains no audio or no detectable speech."""


class NetworkError(SoctraError):
    """Raised when a network or connection failure occurs."""


class ToolMissingError(SoctraError):
    """Raised when an external dependency (yt-dlp, ffmpeg, faster-whisper) is missing."""


VALID_MODEL_SIZES: frozenset[str] = frozenset(
    {
        "tiny",
        "tiny.en",
        "base",
        "base.en",
        "small",
        "small.en",
        "medium",
        "medium.en",
        "large-v1",
        "large-v2",
        "large-v3",
        "turbo",
        "distil-large-v2",
        "distil-large-v3",
        "distil-medium.en",
        "distil-small.en",
    }
)


@dataclass
class ResearchConfig:
    """Budget settings for Instagram browser research."""

    max_reels_per_session: int = 30
    max_sessions_per_day: int = 2


@dataclass
class VoiceConfig:
    """Local Kokoro TTS settings."""

    lang: str = "a"
    name: str = "af_heart"
    speed: float = 1.0


@dataclass
class BlenderConfig:
    """Render target settings for SafeBlenderMCP (smcp) 3D style."""

    width: int = 1080
    height: int = 1920
    fps: int = 30
    render_dir: Path = field(default_factory=lambda: Path("output/blender"))


@dataclass
class AudioConfig:
    """SFX and background music mixing levels relative to voiceover."""

    sfx_enabled: bool = True
    sfx_dir: Path = field(default_factory=lambda: Path("assets/sfx"))
    sfx_relative_db: float = -10.0
    sfx_duck_db: float = -5.0
    sfx_density: str = "medium"
    bgm_enabled: bool = False
    bgm_path: Path | None = None
    bgm_relative_db: float = -22.0
    bgm_duck_db: float = -6.0


@dataclass
class AssetsConfig:
    """Local license-checked illustration & icon library settings."""

    library_dir: Path = field(default_factory=lambda: Path("assets/library"))
    default_family: str = "tabler"
    missing_log: Path = field(default_factory=lambda: Path("assets/library/missing_keywords.log"))


@dataclass
class LoopsConfig:
    """Open-and-close curiosity loop script rules and audio pause timing."""

    series_teaser: bool = False
    pause_ms: int = 250
    max_open_gap: int = 2
    max_retries: int = 3


@dataclass
class PublishConfig:
    """Non-secret multi-platform publishing defaults and safety guardrails."""

    draft_only: bool = True
    max_posts_per_day: int = 2
    min_jitter_sec: int = 45
    max_jitter_sec: int = 120
    ledger_path: Path = field(default_factory=lambda: Path(".soctra_cache/publish_ledger.jsonl"))
    browser_profile_dir: Path = field(default_factory=lambda: Path(".soctra_cache/browser_profile"))
    tiktok_driver: str = "api_draft"
    ig_driver: str = "graph_dev"
    x_driver: str = "browser_stage"
    reddit_driver: str = "browser_stage"


@dataclass
class AvatarConfig:
    """Optional reusable corner avatar / lip-sync sprite sheet settings."""

    enabled: bool = False
    image: Path | None = None
    cols: int = 1
    rows: int = 1
    bodies_image: Path | None = None
    bodies_cols: int = 2
    bodies_rows: int = 2
    emotions_image: Path | None = None
    emotions_cols: int = 3
    emotions_rows: int = 2
    sticker_border_px: int = 12


@dataclass
class SoctraConfig:
    """Runtime configuration for Soctra."""

    model_size: str = "small"
    device: str = "cpu"
    compute_type: str = "int8"
    language: str | None = None
    vad_filter: bool = True
    cookies_file: Path | None = None
    cache_dir: Path = field(default_factory=lambda: Path(".soctra_cache"))
    output_dir: Path = field(default_factory=lambda: Path("output"))
    temp_dir: Path = field(default_factory=lambda: Path(".soctra_tmp"))
    keep_audio: bool = False
    check_ytdlp_updates: bool = True
    research: ResearchConfig = field(default_factory=ResearchConfig)
    voice: VoiceConfig = field(default_factory=VoiceConfig)
    blender: BlenderConfig = field(default_factory=BlenderConfig)
    audio: AudioConfig = field(default_factory=AudioConfig)
    assets: AssetsConfig = field(default_factory=AssetsConfig)
    loops: LoopsConfig = field(default_factory=LoopsConfig)
    publish: PublishConfig = field(default_factory=PublishConfig)
    avatar: AvatarConfig = field(default_factory=AvatarConfig)


@dataclass(frozen=True)
class VideoRef:
    """Normalized reference to a supported social media video."""

    platform: str
    video_id: str
    url: str


@dataclass(frozen=True)
class Segment:
    """A single timestamped transcript segment."""

    start: float
    end: float
    text: str

    def to_dict(self) -> dict[str, Any]:
        return {"start": round(self.start, 3), "end": round(self.end, 3), "text": self.text}

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Segment:
        return cls(
            start=float(data["start"]),
            end=float(data["end"]),
            text=str(data["text"]),
        )


@dataclass
class TranscriptResult:
    """Complete transcript output for a single video."""

    video: VideoRef
    language: str
    source: str  # "captions" or "whisper"
    segments: list[Segment]
    text: str
    cached: bool = False
    output_files: dict[str, Path] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "platform": self.video.platform,
            "video_id": self.video.video_id,
            "url": self.video.url,
            "language": self.language,
            "source": self.source,
            "text": self.text,
            "segments": [s.to_dict() for s in self.segments],
            "output_files": {k: str(v) for k, v in self.output_files.items()},
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> TranscriptResult:
        video = VideoRef(
            platform=str(data["platform"]),
            video_id=str(data["video_id"]),
            url=str(data["url"]),
        )
        segments = [Segment.from_dict(s) for s in data.get("segments", [])]
        output_files = {str(k): Path(v) for k, v in data.get("output_files", {}).items()}
        return cls(
            video=video,
            language=str(data["language"]),
            source=str(data["source"]),
            segments=segments,
            text=str(data["text"]),
            cached=bool(data.get("cached", False)),
            output_files=output_files,
        )


@dataclass
class JobStatus:
    """Status snapshot for a queued or running transcription job."""

    job_id: str
    url: str
    state: str  # queued, fetching_captions, downloading, transcribing, exporting, cached, done, failed
    progress: float = 0.0
    message: str = ""
    result: TranscriptResult | None = None
    error: str | None = None


@dataclass(frozen=True)
class WordTiming:
    """Single word timestamp for word-by-word caption highlighting."""

    word: str
    start: float
    end: float

    def to_dict(self) -> dict[str, Any]:
        return {"word": self.word, "start": round(self.start, 3), "end": round(self.end, 3)}


@dataclass(frozen=True)
class VoiceSegment:
    """Synthesized sentence/scene with timing and word-level timestamps."""

    index: int
    text: str
    start: float
    end: float
    duration: float
    words: list[WordTiming] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "index": self.index,
            "text": self.text,
            "start": round(self.start, 3),
            "end": round(self.end, 3),
            "duration": round(self.duration, 3),
            "words": [w.to_dict() for w in self.words],
        }


@dataclass
class VoiceResult:
    """Complete Kokoro voiceover output with audio and timing metadata."""

    audio_path: Path
    sample_rate: int
    total_duration: float
    language: str
    voice: str
    segments: list[VoiceSegment]
    words: list[WordTiming]
    timing_json_path: Path
