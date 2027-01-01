from __future__ import annotations

from .jobs import VoiceStudioManager
from .models import (
    BACKGROUND_GRADIENT_PRESETS,
    CAPTION_PRESETS,
    SOCTRA_MODES_CATALOG,
    VOICE_STAGES,
    AlignedWord,
    AudioMetadata,
    BackgroundSpec,
    CaptionSegment,
    CaptionStyle,
    VoiceJobStatus,
    VoiceStudioProject,
)
from .render import render_voice_studio_video
from .transcribe_align import get_runtime_capabilities, transcribe_and_align
from .bridge import align_scenes_to_voice, load_voice_result, voice_result_from_recording

__all__ = [
    "VoiceStudioManager",
    "VoiceStudioProject",
    "CaptionStyle",
    "BackgroundSpec",
    "CAPTION_PRESETS",
    "BACKGROUND_GRADIENT_PRESETS",
    "SOCTRA_MODES_CATALOG",
    "VOICE_STAGES",
    "AudioMetadata",
    "AlignedWord",
    "CaptionSegment",
    "VoiceJobStatus",
    "transcribe_and_align",
    "render_voice_studio_video",
    "get_runtime_capabilities",
    "voice_result_from_recording",
    "load_voice_result",
    "align_scenes_to_voice",
]
