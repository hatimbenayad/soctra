from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from datetime import date
from pathlib import Path
from typing import Any

from soctra.api import transcribe
from soctra.config import load_config
from soctra.models import SoctraConfig, SoctraError


class BudgetExceededError(SoctraError):
    """Raised when the configured per-session or daily research budget is reached."""


class ResearchStoppedError(SoctraError):
    """Raised immediately when a captcha, account warning, or login challenge is detected."""


_ANOMALY_PATTERNS = (
    "captcha",
    "unusual activity",
    "suspicious activity",
    "confirm your account",
    "log in to continue",
    "login challenge",
    "checkpoint",
    "account has been",
    "temporarily locked",
)


def check_page_safety(text_or_signal: str) -> None:
    """Stop immediately if any captcha, warning, or login challenge is detected."""
    low = (text_or_signal or "").lower()
    for pattern in _ANOMALY_PATTERNS:
        if pattern in low:
            raise ResearchStoppedError(
                f"Research stopped immediately due to platform safety signal ('{pattern}'). "
                "Do not retry; inspect the browser manually."
            )


@dataclass
class ReelObservation:
    """Metadata and transcript captured for a single inspected Reel."""

    url: str
    creator: str
    caption: str
    likes: int | None = None
    comments: int | None = None
    shares: int | None = None
    views: int | None = None
    transcript_text: str | None = None
    transcript_error: str | None = None


@dataclass
class RankedTopic:
    """Estimated engagement ranking for an observed Reel."""

    observation: ReelObservation
    estimated_score: float
    is_estimate: bool = True
    signal_note: str = ""


class ResearchSession:
    """Tracks Reel inspections within a single research session."""

    def __init__(self, budget: ResearchBudget, max_reels: int) -> None:
        self._budget = budget
        self.max_reels = max_reels
        self.reels_inspected = 0

    def record_reel(self) -> int:
        if self.reels_inspected >= self.max_reels:
            raise BudgetExceededError(
                f"Reached per-session limit ({self.max_reels} Reels). Stop this research session."
            )
        self.reels_inspected += 1
        self._budget._increment_reels()
        return self.reels_inspected


class ResearchBudget:
    """Persists and enforces daily session and Reel caps in <cache_dir>/research_budget.json."""

    def __init__(
        self,
        cache_dir: Path,
        max_reels_per_session: int = 30,
        max_sessions_per_day: int = 2,
        today: date | None = None,
    ) -> None:
        self.state_path = Path(cache_dir) / "research_budget.json"
        self.max_reels_per_session = max_reels_per_session
        self.max_sessions_per_day = max_sessions_per_day
        self._day_key = (today or date.today()).isoformat()
        self._state = self._load()

    def _load(self) -> dict[str, Any]:
        if self.state_path.is_file():
            try:
                data = json.loads(self.state_path.read_text(encoding="utf-8"))
                if data.get("date") == self._day_key:
                    return data
            except (OSError, ValueError):
                pass
        return {"date": self._day_key, "sessions": 0, "reels": 0}

    def _save(self) -> None:
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        self.state_path.write_text(json.dumps(self._state, indent=2), encoding="utf-8")

    def start_session(self) -> ResearchSession:
        if int(self._state.get("sessions", 0)) >= self.max_sessions_per_day:
            raise BudgetExceededError(
                f"Reached daily limit ({self.max_sessions_per_day} sessions today). Stop for today."
            )
        self._state["sessions"] = int(self._state.get("sessions", 0)) + 1
        self._save()
        return ResearchSession(self, self.max_reels_per_session)

    def _increment_reels(self) -> None:
        self._state["reels"] = int(self._state.get("reels", 0)) + 1
        self._save()


def collect_reel_observation(
    url: str,
    creator: str,
    caption: str,
    likes: int | None = None,
    comments: int | None = None,
    shares: int | None = None,
    views: int | None = None,
    session: ResearchSession | None = None,
    config: SoctraConfig | None = None,
) -> ReelObservation:
    """Record a Reel inspection against budget and attach its Soctra transcript."""
    cfg = config or load_config()
    if session is not None:
        session.record_reel()

    transcript_text: str | None = None
    transcript_error: str | None = None
    try:
        res = transcribe(url, config=cfg)
        transcript_text = res.text
    except SoctraError as exc:
        transcript_error = str(exc)

    return ReelObservation(
        url=url,
        creator=creator,
        caption=caption,
        likes=likes,
        comments=comments,
        shares=shares,
        views=views,
        transcript_text=transcript_text,
        transcript_error=transcript_error,
    )


def rank_observations(observations: list[ReelObservation]) -> list[RankedTopic]:
    """Rank Reels by estimated engagement using visible numbers (views are often hidden)."""
    ranked: list[RankedTopic] = []
    for obs in observations:
        likes = max(0, obs.likes or 0)
        comments = max(0, obs.comments or 0)
        shares = max(0, obs.shares or 0)

        # Comments and shares carry higher intent than passive likes; ratio helps normalize.
        score = float(likes) + float(comments * 10) + float(shares * 15)
        ratio = (likes / comments) if comments > 0 else float(likes)
        note = (
            f"Estimate from visible numbers (likes={likes}, comments={comments}, "
            f"shares={obs.shares if obs.shares is not None else 'hidden'}, "
            f"views={obs.views if obs.views is not None else 'hidden'}, "
            f"likes/comments={ratio:.1f})"
        )
        ranked.append(
            RankedTopic(
                observation=obs,
                estimated_score=round(score, 2),
                is_estimate=True,
                signal_note=note,
            )
        )

    ranked.sort(key=lambda r: r.estimated_score, reverse=True)
    return ranked


def save_research_report(
    topic: str,
    ranked: list[RankedTopic],
    output_dir: Path,
    today: date | None = None,
) -> tuple[Path, Path]:
    """Write JSON and Markdown research reports to output_dir."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    slug = re.sub(r"[^a-z0-9]+", "_", topic.lower()).strip("_") or "topic"
    day = (today or date.today()).isoformat()
    base = f"research_{slug}_{day}"

    json_path = out_dir / f"{base}.json"
    md_path = out_dir / f"{base}.md"

    payload = {
        "topic": topic,
        "date": day,
        "is_estimate": True,
        "items": [
            {
                "estimated_score": item.estimated_score,
                "signal_note": item.signal_note,
                "observation": asdict(item.observation),
            }
            for item in ranked
        ],
    }
    json_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    lines = [
        f"# Research Report: {topic} ({day})",
        "",
        "> Note: Rankings are estimates based on visible engagement numbers.",
        "",
    ]
    for idx, item in enumerate(ranked, start=1):
        obs = item.observation
        lines.extend(
            [
                f"## {idx}. {obs.creator} (Estimated score: {item.estimated_score})",
                f"- **URL:** {obs.url}",
                f"- **Signals:** {item.signal_note}",
                f"- **Caption:** {obs.caption}",
                f"- **Transcript:** {obs.transcript_text or f'(unavailable: {obs.transcript_error})'}",
                "",
            ]
        )
    md_path.write_text("\n".join(lines), encoding="utf-8")
    return json_path, md_path
