from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from soctra.models import SoctraError


class PublishBlockedError(SoctraError):
    """Raised when a platform returns an auth error, CAPTCHA, checkpoint, or rate block.

    Triggers the ledger circuit breaker so the agent halts immediately without retrying.
    """


class DuplicatePublishError(SoctraError):
    """Raised when the same (video, platform, caption) is already in-flight, drafted, or published."""


class DailyQuotaExceededError(SoctraError):
    """Raised when a platform has reached its configured daily publishing limit."""


@dataclass
class PublishMetadata:
    """Platform-agnostic content metadata supplied to a publisher."""

    caption: str
    hashtags: list[str] = field(default_factory=list)
    title: str | None = None
    subreddit: str | None = None
    flair_id: str | None = None
    media_url: str | None = None
    extra: dict[str, Any] = field(default_factory=dict)

    def formatted_caption(self, max_len: int | None = None) -> str:
        base = (self.caption or "").strip()
        tags: list[str] = []
        seen: set[str] = set()
        for raw in self.hashtags:
            cleaned = raw.strip()
            if not cleaned:
                continue
            tag = cleaned if cleaned.startswith("#") else f"#{cleaned}"
            low = tag.lower()
            if low not in seen and low not in base.lower():
                seen.add(low)
                tags.append(tag)
        combined = f"{base} {' '.join(tags)}".strip() if tags else base
        if max_len is not None and len(combined) > max_len:
            return combined[:max_len].rstrip()
        return combined


@dataclass(frozen=True)
class PreflightResult:
    """Validation result produced before any external API call or browser action."""

    platform: str
    driver: str
    ok: bool
    issues: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class PublishReceipt:
    """Structured outcome returned by every publisher operation."""

    platform: str
    driver: str
    status: str  # "dry_run", "drafted", "staged", "published", "failed", "blocked"
    idempotency_key: str = ""
    remote_id: str | None = None
    url: str | None = None
    message: str = ""
    details: dict[str, Any] = field(default_factory=dict)


def validate_video_file(video_path: Path, max_bytes: int | None = None) -> list[str]:
    """Shared local video file sanity checks for preflight."""
    issues: list[str] = []
    path = Path(video_path)
    if not path.is_file():
        return [f"Video file not found: {path}"]
    size = path.stat().st_size
    if size <= 0:
        issues.append(f"Video file is empty: {path}")
    if path.suffix.lower() != ".mp4":
        issues.append(f"Expected an .mp4 video file, got '{path.suffix or '(none)'}'.")
    if max_bytes is not None and size > max_bytes:
        limit_mb = max_bytes / (1024 * 1024)
        actual_mb = size / (1024 * 1024)
        issues.append(f"Video size {actual_mb:.1f} MB exceeds platform limit of {limit_mb:.0f} MB.")
    return issues


class BasePublisher(ABC):
    """Abstract interface implemented by every platform publisher driver."""

    platform: str = ""
    driver_name: str = ""

    @abstractmethod
    def preflight(self, video_path: Path, metadata: PublishMetadata) -> PreflightResult:
        """Validate video file, metadata constraints, and driver prerequisites without side effects."""

    def dry_run(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        """Run preflight checks and return a structured preview receipt with zero side effects."""
        check = self.preflight(video_path, metadata)
        status = "dry_run" if check.ok else "failed"
        msg = (
            f"Dry-run OK for {self.platform} ({self.driver_name})."
            if check.ok
            else f"Dry-run failed for {self.platform}: {'; '.join(check.issues)}"
        )
        return PublishReceipt(
            platform=self.platform,
            driver=self.driver_name,
            status=status,
            message=msg,
            details={
                "video_path": str(Path(video_path)),
                "issues": list(check.issues),
                "warnings": list(check.warnings),
            },
        )

    @abstractmethod
    def publish_draft(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        """Upload to platform drafts/inbox or stage locally for human review & final click."""

    @abstractmethod
    def publish_live(
        self,
        video_path: Path,
        metadata: PublishMetadata,
        *,
        approved: bool = False,
    ) -> PublishReceipt:
        """Publish publicly. Must fail closed unless approved=True."""
