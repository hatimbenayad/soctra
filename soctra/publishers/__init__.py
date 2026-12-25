from __future__ import annotations

from pathlib import Path
from typing import Callable, Sequence

from soctra.models import ConfigError, PublishConfig, SoctraError
from soctra.publish import ApprovalRequiredError
from soctra.publishers.base import (
    BasePublisher,
    DailyQuotaExceededError,
    DuplicatePublishError,
    PreflightResult,
    PublishBlockedError,
    PublishMetadata,
    PublishReceipt,
)
from soctra.publishers.instagram import InstagramPublisher
from soctra.publishers.ledger import IdempotencyLedger, apply_jitter, compute_idempotency_key
from soctra.publishers.reddit import RedditPublisher
from soctra.publishers.secrets import SecretStore, redact_secret
from soctra.publishers.tiktok import TikTokPublisher
from soctra.publishers.x_twitter import XPublisher

PUBLISHER_REGISTRY: dict[str, type[BasePublisher]] = {
    "tiktok": TikTokPublisher,
    "instagram": InstagramPublisher,
    "x": XPublisher,
    "twitter": XPublisher,
    "reddit": RedditPublisher,
}


def get_publisher(
    platform: str,
    *,
    config: PublishConfig | None = None,
    secrets: SecretStore | None = None,
    driver: str | None = None,
) -> BasePublisher:
    """Instantiate a registered platform publisher by name."""
    key = platform.strip().lower()
    cls = PUBLISHER_REGISTRY.get(key)
    if cls is None:
        supported = ", ".join(sorted({"tiktok", "instagram", "x", "reddit"}))
        raise ConfigError(f"Unsupported publish platform '{platform}'. Supported: {supported}.")
    return cls(config=config, secrets=secrets, driver=driver)


def publish_all(
    video_path: Path | str,
    metadata: PublishMetadata,
    targets: Sequence[str],
    *,
    config: PublishConfig | None = None,
    secrets: SecretStore | None = None,
    ledger: IdempotencyLedger | None = None,
    dry_run: bool = False,
    live: bool = False,
    approved: bool = False,
    sleep_fn: Callable[[float], None] | None = None,
) -> list[PublishReceipt]:
    """Orchestrate safe, idempotent, jittered publishing across one or more target platforms."""
    cfg = config or PublishConfig()
    secret_store = secrets or SecretStore()
    active_ledger = ledger or IdempotencyLedger(cfg.ledger_path)
    video = Path(video_path)

    clean_targets: list[str] = []
    seen: set[str] = set()
    for raw in targets:
        norm = raw.strip().lower()
        if norm == "twitter":
            norm = "x"
        if norm and norm not in seen:
            seen.add(norm)
            clean_targets.append(norm)

    if not clean_targets:
        raise ConfigError("At least one target platform must be specified (tiktok, instagram, x, reddit).")

    if live and not dry_run:
        if cfg.draft_only:
            raise ApprovalRequiredError(
                "Live publishing is blocked because [publish].draft_only is True. "
                "Set draft_only = false in soctra.toml (or pass --live --yes via CLI) after reviewing the video."
            )
        if not approved:
            raise ApprovalRequiredError(
                "Live publishing requires explicit human approval (approved=True)."
            )

    receipts: list[PublishReceipt] = []
    for idx, platform in enumerate(clean_targets):
        publisher = get_publisher(platform, config=cfg, secrets=secret_store)

        if dry_run:
            receipts.append(publisher.dry_run(video, metadata))
            continue

        # Preflight BEFORE reserving an idempotency slot so invalid inputs don't pollute the ledger.
        check = publisher.preflight(video, metadata)
        if not check.ok:
            raise SoctraError(f"{platform} preflight failed: {'; '.join(check.issues)}")

        caption_for_key = (
            f"{metadata.title or ''}|{metadata.formatted_caption()}"
            if platform == "reddit"
            else metadata.formatted_caption()
        )
        idem_key = compute_idempotency_key(video, platform, caption_for_key)

        active_ledger.check_and_reserve(
            idempotency_key=idem_key,
            platform=platform,
            driver=publisher.driver_name,
            video_path=video,
            max_posts_per_day=cfg.max_posts_per_day,
        )

        if idx > 0:
            apply_jitter(cfg.min_jitter_sec, cfg.max_jitter_sec, sleep_fn=sleep_fn)

        try:
            if live:
                receipt = publisher.publish_live(video, metadata, approved=approved)
            else:
                receipt = publisher.publish_draft(video, metadata)
        except PublishBlockedError as exc:
            active_ledger.record_outcome(
                idempotency_key=idem_key,
                platform=platform,
                driver=publisher.driver_name,
                status="blocked",
                video_path=video,
                message=str(exc),
            )
            raise
        except Exception as exc:
            active_ledger.record_outcome(
                idempotency_key=idem_key,
                platform=platform,
                driver=publisher.driver_name,
                status="failed",
                video_path=video,
                message=str(exc),
            )
            raise

        final_receipt = PublishReceipt(
            platform=receipt.platform,
            driver=receipt.driver,
            status=receipt.status,
            idempotency_key=idem_key,
            remote_id=receipt.remote_id,
            url=receipt.url,
            message=receipt.message,
            details=receipt.details,
        )
        active_ledger.record_outcome(
            idempotency_key=idem_key,
            platform=platform,
            driver=publisher.driver_name,
            status=final_receipt.status,
            video_path=video,
            remote_id=final_receipt.remote_id,
            url=final_receipt.url,
            message=final_receipt.message,
        )
        receipts.append(final_receipt)

    return receipts


__all__ = [
    "BasePublisher",
    "DailyQuotaExceededError",
    "DuplicatePublishError",
    "IdempotencyLedger",
    "InstagramPublisher",
    "PUBLISHER_REGISTRY",
    "PreflightResult",
    "PublishBlockedError",
    "PublishMetadata",
    "PublishReceipt",
    "RedditPublisher",
    "SecretStore",
    "TikTokPublisher",
    "XPublisher",
    "apply_jitter",
    "compute_idempotency_key",
    "get_publisher",
    "publish_all",
    "redact_secret",
]
