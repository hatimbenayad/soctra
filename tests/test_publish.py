from pathlib import Path
import pytest

from soctra.models import SoctraError, VoiceResult
from soctra.pipeline import PipelineResult
from soctra.publish import (
    TIKTOK_MAX_CAPTION_LEN,
    ApprovalRequiredError,
    authorize_tiktok_publish,
    prepare_tiktok_publish,
)


def _sample_pipeline_result(tmp_path: Path, caption: str = "Cool dev tip") -> PipelineResult:
    mp4 = tmp_path / "short.mp4"
    mp4.write_bytes(b"mp4data")
    wav = tmp_path / "short.wav"
    wav.write_bytes(b"RIFF")
    timing = tmp_path / "short.timing.json"
    timing.write_text("{}", encoding="utf-8")
    vr = VoiceResult(
        audio_path=wav,
        sample_rate=24000,
        total_duration=3.0,
        language="a",
        voice="af_heart",
        segments=[],
        words=[],
        timing_json_path=timing,
    )
    return PipelineResult(
        video_path=mp4,
        voice_result=vr,
        check_frames=[],
        caption=caption,
        approved=False,
    )


def test_prepare_tiktok_publish_formats_hashtags_and_caps_length(tmp_path: Path) -> None:
    pr = _sample_pipeline_result(tmp_path, caption="x" * 2195)
    preview = prepare_tiktok_publish(pr, hashtags=["coding", "#Coding", "python"])
    assert len(preview.caption) <= TIKTOK_MAX_CAPTION_LEN
    assert preview.video_path == pr.video_path

    pr2 = _sample_pipeline_result(tmp_path, caption="Hello world")
    preview2 = prepare_tiktok_publish(pr2, hashtags=["coding", "#Coding", "python"])
    assert preview2.caption == "Hello world #coding #python"


def test_prepare_tiktok_publish_missing_video_raises(tmp_path: Path) -> None:
    pr = _sample_pipeline_result(tmp_path)
    pr.video_path.unlink()
    with pytest.raises(SoctraError, match="not found"):
        prepare_tiktok_publish(pr)


def test_authorize_tiktok_publish_requires_explicit_approval(tmp_path: Path) -> None:
    pr = _sample_pipeline_result(tmp_path)
    preview = prepare_tiktok_publish(pr)

    with pytest.raises(ApprovalRequiredError):
        authorize_tiktok_publish(preview, approved=False)

    with pytest.raises(ApprovalRequiredError):
        authorize_tiktok_publish(preview, approved=False, confirm_fn=lambda p: False)

    pkg = authorize_tiktok_publish(preview, approved=False, confirm_fn=lambda p: True)
    assert pkg.approved is True
    assert pkg.formatted_caption == "Cool dev tip"

    pkg2 = authorize_tiktok_publish(preview, approved=True)
    assert pkg2.approved is True
