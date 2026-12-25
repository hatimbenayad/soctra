from __future__ import annotations

import hashlib
import json
import random
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from soctra.publishers.base import DailyQuotaExceededError, DuplicatePublishError

ACTIVE_OR_DONE_STATUSES = frozenset({"in_flight", "drafted", "staged", "published"})
QUOTA_COUNTED_STATUSES = frozenset({"drafted", "staged", "published"})


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def compute_idempotency_key(video_path: Path, platform: str, formatted_caption: str) -> str:
    """Deterministic key: sha256(video_bytes):platform:sha256(normalized_caption)."""
    path = Path(video_path)
    video_hasher = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            video_hasher.update(chunk)
    norm_caption = " ".join((formatted_caption or "").strip().split())
    caption_hash = hashlib.sha256(norm_caption.encode("utf-8")).hexdigest()[:16]
    return f"{video_hasher.hexdigest()[:16]}:{platform.strip().lower()}:{caption_hash}"


def apply_jitter(
    min_sec: int,
    max_sec: int,
    *,
    sleep_fn: Callable[[float], None] | None = None,
    rng: random.Random | None = None,
) -> float:
    """Sleep for a randomized delay in [min_sec, max_sec] to avoid robotic burst patterns."""
    if max_sec <= 0 or max_sec < min_sec:
        return 0.0
    gen = rng if rng is not None else random
    delay = gen.uniform(float(min_sec), float(max_sec))
    sleeper = sleep_fn if sleep_fn is not None else time.sleep
    if delay > 0:
        sleeper(delay)
    return delay


@dataclass(frozen=True)
class LedgerEntry:
    """Single append-only record in the publish idempotency ledger."""

    timestamp: str
    idempotency_key: str
    platform: str
    driver: str
    status: str
    video_path: str
    remote_id: str | None = None
    url: str | None = None
    message: str = ""

    def to_json(self) -> str:
        return json.dumps(
            {
                "timestamp": self.timestamp,
                "idempotency_key": self.idempotency_key,
                "platform": self.platform,
                "driver": self.driver,
                "status": self.status,
                "video_path": self.video_path,
                "remote_id": self.remote_id,
                "url": self.url,
                "message": self.message,
            },
            ensure_ascii=False,
        )

    @classmethod
    def from_dict(cls, data: dict) -> LedgerEntry:
        return cls(
            timestamp=str(data.get("timestamp", "")),
            idempotency_key=str(data.get("idempotency_key", "")),
            platform=str(data.get("platform", "")),
            driver=str(data.get("driver", "")),
            status=str(data.get("status", "")),
            video_path=str(data.get("video_path", "")),
            remote_id=data.get("remote_id"),
            url=data.get("url"),
            message=str(data.get("message", "")),
        )


class IdempotencyLedger:
    """Append-only JSONL ledger enforcing idempotency, daily quotas, and circuit-breaker state."""

    def __init__(self, ledger_path: Path | str = Path(".soctra_cache/publish_ledger.jsonl")) -> None:
        self.ledger_path = Path(ledger_path)

    def read_entries(self) -> list[LedgerEntry]:
        if not self.ledger_path.is_file():
            return []
        entries: list[LedgerEntry] = []
        with self.ledger_path.open("r", encoding="utf-8") as fh:
            for line in fh:
                raw = line.strip()
                if not raw:
                    continue
                try:
                    entries.append(LedgerEntry.from_dict(json.loads(raw)))
                except json.JSONDecodeError:
                    continue
        return entries

    def latest_by_key(self) -> dict[str, LedgerEntry]:
        latest: dict[str, LedgerEntry] = {}
        for entry in self.read_entries():
            latest[entry.idempotency_key] = entry
        return latest

    def _append(self, entry: LedgerEntry) -> None:
        self.ledger_path.parent.mkdir(parents=True, exist_ok=True)
        with self.ledger_path.open("a", encoding="utf-8") as fh:
            fh.write(entry.to_json() + "\n")

    def count_today(self, platform: str, *, now: datetime | None = None) -> int:
        """Count distinct idempotency keys that completed on `platform` today (UTC)."""
        target_day = (now or _utc_now()).date().isoformat()
        target_platform = platform.strip().lower()
        latest = self.latest_by_key()
        count = 0
        for entry in latest.values():
            if entry.platform != target_platform:
                continue
            if entry.status not in QUOTA_COUNTED_STATUSES:
                continue
            if entry.timestamp.startswith(target_day):
                count += 1
        return count

    def check_and_reserve(
        self,
        *,
        idempotency_key: str,
        platform: str,
        driver: str,
        video_path: Path,
        max_posts_per_day: int,
        now: datetime | None = None,
    ) -> LedgerEntry:
        """Verify duplicate & daily quota constraints, then write an `in_flight` lock record."""
        latest = self.latest_by_key()
        existing = latest.get(idempotency_key)
        if existing is not None and existing.status in ACTIVE_OR_DONE_STATUSES:
            raise DuplicatePublishError(
                f"Duplicate publish blocked for {platform} (key={idempotency_key}, status={existing.status}). "
                "Modify the video or caption if you intentionally want to create a new post."
            )

        today_count = self.count_today(platform, now=now)
        if today_count >= max_posts_per_day:
            raise DailyQuotaExceededError(
                f"Daily publish quota reached for {platform}: {today_count}/{max_posts_per_day} today. "
                "Wait until tomorrow (UTC) or raise [publish].max_posts_per_day in soctra.toml."
            )

        entry = LedgerEntry(
            timestamp=(now or _utc_now()).isoformat(),
            idempotency_key=idempotency_key,
            platform=platform.strip().lower(),
            driver=driver,
            status="in_flight",
            video_path=str(Path(video_path)),
            message="Reserved before publish call.",
        )
        self._append(entry)
        return entry

    def record_outcome(
        self,
        *,
        idempotency_key: str,
        platform: str,
        driver: str,
        status: str,
        video_path: Path,
        remote_id: str | None = None,
        url: str | None = None,
        message: str = "",
        now: datetime | None = None,
    ) -> LedgerEntry:
        entry = LedgerEntry(
            timestamp=(now or _utc_now()).isoformat(),
            idempotency_key=idempotency_key,
            platform=platform.strip().lower(),
            driver=driver,
            status=status,
            video_path=str(Path(video_path)),
            remote_id=remote_id,
            url=url,
            message=message,
        )
        self._append(entry)
        return entry
