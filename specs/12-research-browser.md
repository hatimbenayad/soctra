# Spec 12: `research` — Browser Research Budget, Observation & Ranking (Part 3)

## Branch
`feat/research-browser` → `develop`

## Purpose
Provide the local session/daily budget enforcer, anomaly-stop guardrails, Reel observation + Soctra transcript collector, and estimated engagement ranker for the browser research step (driven via Playwright MCP on a dedicated Chrome profile).

## Inputs
- `topic: str` — Search topic for Instagram research.
- `config.research` from `soctra.toml`:
  - `max_reels_per_session: int = 30`
  - `max_sessions_per_day: int = 2`
- Observed Reel metadata from the browser (`url`, `creator`, `caption`, `likes`, `comments`, optional `shares`/`views`).
- Page safety signals (for detecting captcha, account warning, or forced login challenge).

## Outputs
- `soctra/research.py`:
  - `BudgetExceededError(SoctraError)` — raised when `max_reels_per_session` or `max_sessions_per_day` is reached.
  - `ResearchStoppedError(SoctraError)` — raised immediately when a captcha, warning, or login challenge is detected (never retries).
  - `ResearchBudget`: persists daily session and Reel counts in `<cache_dir>/research_budget.json` keyed by `YYYY-MM-DD`; enforces `start_session()` and `record_reel()`.
  - `check_page_safety(text_or_signal: str) -> None`: scans for captcha / warning / login challenge indicators and raises `ResearchStoppedError` immediately.
  - `ReelObservation` dataclass (`url`, `creator`, `caption`, `likes`, `comments`, `shares`, `views`, `transcript_text`, `transcript_error`).
  - `collect_reel_observation(...) -> ReelObservation`: enforces budget, calls `soctra.transcribe(url)` for the Reel's spoken text (capturing per-Reel errors cleanly without crashing), and returns `ReelObservation`.
  - `RankedTopic` dataclass (`observation`, `estimated_score`, `is_estimate=True`, `signal_note`).
  - `rank_observations(observations: list[ReelObservation]) -> list[RankedTopic]`: ranks Reels by estimated engagement using visible likes, comments, and likes-to-comments ratio (clearly flagged `is_estimate=True` since views/shares are often hidden).
  - `save_research_report(topic, ranked, output_dir) -> Path`: saves JSON + Markdown research summary.

## Error Cases
- `max_sessions_per_day` or `max_reels_per_session` reached -> raise `BudgetExceededError` with plain-language stop message.
- Captcha, warning, or login challenge detected -> raise `ResearchStoppedError` immediately without retrying.
- Individual Reel transcription fails (private/deleted/no-speech) -> record in `transcript_error` without aborting the research session.

## How It Will Be Tested
- Unit tests (`tests/test_research.py`) using `tmp_path` and mocked `soctra.transcribe`:
  - Enforces `max_sessions_per_day` and `max_reels_per_session` and persists counts across `ResearchBudget` instances.
  - `check_page_safety` raises `ResearchStoppedError` on captcha, warning, or login challenge.
  - `collect_reel_observation` attaches transcript from `soctra.transcribe` and isolates per-Reel `SoctraError`s.
  - `rank_observations` orders Reels by visible engagement signals with `is_estimate=True`.
  - `save_research_report` writes valid `.json` and `.md` reports.
