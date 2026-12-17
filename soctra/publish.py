from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from soctra.models import SoctraError
from soctra.pipeline import PipelineResult

TIKTOK_UPLOAD_URL = "https://www.tiktok.com/tiktokstudio/upload"
TIKTOK_MAX_CAPTION_LEN = 2200


class ApprovalRequiredError(SoctraError):
    """Raised when TikTok publishing is attempted without explicit human approval."""


@dataclass(frozen=True)
class PublishPreview:
    """Finished video + formatted caption presented to the user for approval."""

    video_path: Path
    caption: str
    check_frames: list[Path]
    upload_url: str = TIKTOK_UPLOAD_URL


@dataclass(frozen=True)
class PublishPackage:
    """Authorized upload package ready for Playwright MCP browser upload."""

    video_path: Path
    formatted_caption: str
    upload_url: str
    approved: bool


def _format_caption(caption: str, hashtags: list[str] | None) -> str:
    base = (caption or "").strip()
    tags: list[str] = []
    seen: set[str] = set()
    for raw in hashtags or []:
        cleaned = raw.strip()
        if not cleaned:
            continue
        tag = cleaned if cleaned.startswith("#") else f"#{cleaned}"
        low = tag.lower()
        if low not in seen and low not in base.lower():
            seen.add(low)
            tags.append(tag)

    combined = f"{base} {' '.join(tags)}".strip() if tags else base
    if not combined:
        raise SoctraError("Cannot publish with an empty TikTok caption.")
    if len(combined) > TIKTOK_MAX_CAPTION_LEN:
        combined = combined[:TIKTOK_MAX_CAPTION_LEN].rstrip()
    return combined


def prepare_tiktok_publish(
    pipeline_result: PipelineResult,
    hashtags: list[str] | None = None,
) -> PublishPreview:
    """Validate finished video artifacts and build a PublishPreview for human review."""
    video_path = Path(pipeline_result.video_path)
    if not video_path.is_file() or video_path.stat().st_size == 0:
        raise SoctraError(f"Rendered video file not found or empty: {video_path}")

    formatted = _format_caption(pipeline_result.caption, hashtags)
    return PublishPreview(
        video_path=video_path,
        caption=formatted,
        check_frames=list(pipeline_result.check_frames),
        upload_url=TIKTOK_UPLOAD_URL,
    )


def authorize_tiktok_publish(
    preview: PublishPreview,
    approved: bool = False,
    confirm_fn: Callable[[PublishPreview], bool] | None = None,
) -> PublishPackage:
    """Enforce mandatory human confirmation before any TikTok browser upload."""
    is_approved = bool(approved)
    if not is_approved and confirm_fn is not None:
        is_approved = bool(confirm_fn(preview))

    if not is_approved:
        raise ApprovalRequiredError(
            "TikTok publishing requires explicit human approval. "
            "Review the video and caption first, then pass approved=True or confirm interactively."
        )

    return PublishPackage(
        video_path=preview.video_path,
        formatted_caption=preview.caption,
        upload_url=preview.upload_url,
        approved=True,
    )
