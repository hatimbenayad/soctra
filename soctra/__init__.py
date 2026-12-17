"""Soctra: Local, 100% free social media video link to timestamped transcript."""

from soctra.api import TranscriptQueue, transcribe, transcribe_batch
from soctra.config import load_config
from soctra.models import (
    ConfigError,
    CookiesRequiredError,
    JobStatus,
    NetworkError,
    NoSpeechError,
    PrivateVideoError,
    ResearchConfig,
    Segment,
    SoctraConfig,
    SoctraError,
    ToolMissingError,
    TranscriptResult,
    UnsupportedURLError,
    VideoNotFoundError,
    VideoRef,
    VoiceConfig,
    VoiceResult,
    VoiceSegment,
    WordTiming,
)
from soctra.video import SceneSpec, render_video
from soctra.voice import synthesize_voice

__version__ = "0.1.0"

__all__ = [
    "__version__",
    "ConfigError",
    "CookiesRequiredError",
    "JobStatus",
    "NetworkError",
    "NoSpeechError",
    "PrivateVideoError",
    "ResearchConfig",
    "SceneSpec",
    "Segment",
    "SoctraConfig",
    "SoctraError",
    "ToolMissingError",
    "TranscriptQueue",
    "TranscriptResult",
    "UnsupportedURLError",
    "VideoNotFoundError",
    "VideoRef",
    "VoiceConfig",
    "VoiceResult",
    "VoiceSegment",
    "WordTiming",
    "load_config",
    "render_video",
    "synthesize_voice",
    "transcribe",
    "transcribe_batch",
]
