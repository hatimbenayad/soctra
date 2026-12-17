import json
from datetime import date
from pathlib import Path
import pytest

from soctra.models import PrivateVideoError, Segment, SoctraConfig, TranscriptResult, VideoRef
from soctra.research import (
    BudgetExceededError,
    ReelObservation,
    ResearchBudget,
    ResearchStoppedError,
    check_page_safety,
    collect_reel_observation,
    rank_observations,
    save_research_report,
)


def test_research_budget_enforces_sessions_and_reels_and_persists(tmp_path: Path) -> None:
    today = date(2026, 12, 17)
    budget = ResearchBudget(tmp_path, max_reels_per_session=2, max_sessions_per_day=2, today=today)

    s1 = budget.start_session()
    assert s1.record_reel() == 1
    assert s1.record_reel() == 2
    with pytest.raises(BudgetExceededError, match="session"):
        s1.record_reel()

    # Reload from disk and verify persistence
    budget2 = ResearchBudget(tmp_path, max_reels_per_session=2, max_sessions_per_day=2, today=today)
    s2 = budget2.start_session()
    assert s2.reels_inspected == 0

    with pytest.raises(BudgetExceededError, match="daily"):
        budget2.start_session()


@pytest.mark.parametrize(
    "signal",
    [
        "Please solve this CAPTCHA to continue",
        "Suspicious activity detected — confirm your account",
        "You must log in to continue",
        "We noticed unusual activity on your account warning",
    ],
)
def test_check_page_safety_stops_immediately(signal: str) -> None:
    with pytest.raises(ResearchStoppedError):
        check_page_safety(signal)


def test_check_page_safety_allows_normal_content() -> None:
    check_page_safety("Trending GitHub repositories this week — 12.4K likes")


def test_collect_reel_observation_attaches_transcript_and_isolates_errors(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    cfg = SoctraConfig(cache_dir=tmp_path / "cache", output_dir=tmp_path / "out", temp_dir=tmp_path / "tmp")
    budget = ResearchBudget(tmp_path, max_reels_per_session=5, max_sessions_per_day=2)
    session = budget.start_session()

    def fake_transcribe(url: str, config=None):
        if "priv" in url:
            raise PrivateVideoError("Private account.")
        ref = VideoRef(platform="instagram", video_id="pub1", url=url)
        return TranscriptResult(
            video=ref,
            language="en",
            source="whisper",
            segments=[Segment(0.0, 2.0, "Check out this repo.")],
            text="Check out this repo.",
        )

    monkeypatch.setattr("soctra.research.transcribe", fake_transcribe)

    obs1 = collect_reel_observation(
        url="https://www.instagram.com/reel/pub1/",
        creator="@dev",
        caption="Cool tool",
        likes=5000,
        comments=120,
        session=session,
        config=cfg,
    )
    assert obs1.transcript_text == "Check out this repo."
    assert obs1.transcript_error is None

    obs2 = collect_reel_observation(
        url="https://www.instagram.com/reel/priv1/",
        creator="@priv",
        caption="Secret",
        likes=100,
        comments=2,
        session=session,
        config=cfg,
    )
    assert obs2.transcript_text is None
    assert "Private" in (obs2.transcript_error or "")


def test_rank_observations_and_save_report(tmp_path: Path) -> None:
    obs_low = ReelObservation(url="u1", creator="@a", caption="Low", likes=100, comments=5)
    obs_high = ReelObservation(url="u2", creator="@b", caption="High", likes=4000, comments=200, shares=50)

    ranked = rank_observations([obs_low, obs_high])
    assert ranked[0].observation.url == "u2"
    assert ranked[0].is_estimate is True
    assert ranked[0].estimated_score > ranked[1].estimated_score

    json_path, md_path = save_research_report("trending github repos", ranked, tmp_path)
    assert json_path.is_file() and md_path.is_file()
    payload = json.loads(json_path.read_text(encoding="utf-8"))
    assert payload["topic"] == "trending github repos"
    assert payload["is_estimate"] is True
    assert len(payload["items"]) == 2
