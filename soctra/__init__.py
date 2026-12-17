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
    Segment,
    SoctraConfig,
    SoctraError,
    ToolMissingError,
    TranscriptResult,
    UnsupportedURLError,
    VideoNotFoundError,
    VideoRef,
)

__version__ = "0.1.0"

__all__ = [
    "__version__",
    "ConfigError",
    "CookiesRequiredError",
    "JobStatus",
    "NetworkError",
    "NoSpeechError",
    "PrivateVideoError",
    "Segment",
    "SoctraConfig",
    "SoctraError",
    "ToolMissingError",
    "TranscriptQueue",
    "TranscriptResult",
    "UnsupportedURLError",
    "VideoNotFoundError",
    "VideoRef",
    "load_config",
    "transcribe",
    "transcribe_batch",
]
