# Spec 34: Hybrid Multi-Platform Publishing (`soctra/publishers/`)

## Objective
Add a safe, local-first, MIT-compatible multi-platform publishing layer to Soctra covering **TikTok**, **Instagram (Reels)**, **X (Twitter)**, and **Reddit**, following the **Option 3: Hybrid Architecture ("Official-Inbox + Local-Supervised Drafts")**.

This layer keeps Soctra's 100% free, zero-SaaS, Windows-native philosophy while protecting user accounts from shadowbans, credential leakage, and accidental live or duplicate posts.

## Architecture & Module Layout
- `soctra/publish.py`: Preserved unchanged for 100% backward compatibility (`ApprovalRequiredError`, `PublishPreview`, `PublishPackage`, `prepare_tiktok_publish`, `authorize_tiktok_publish`).
- `soctra/publishers/base.py`:
  - Data models: `PublishMetadata`, `PreflightResult`, `PublishReceipt`.
  - Exceptions (all subclassing `SoctraError`): `PublishBlockedError`, `DuplicatePublishError`, `DailyQuotaExceededError`.
  - Abstract base class: `BasePublisher` with `platform`, `driver_name`, `preflight(video_path, metadata)`, `dry_run(video_path, metadata)`, `publish_draft(video_path, metadata)`, `publish_live(video_path, metadata, approved=False)`.
- `soctra/publishers/secrets.py`:
  - `SecretStore`: Reads secrets from OS Credential Manager (`keyring`, optional lazy import) with environment variable fallback (`SOCTRA_<PLATFORM>_<KEY>`).
  - Never reads secrets from `soctra.toml` and provides `redact_secret()` so tokens are never echoed in logs, receipts, or tracebacks.
- `soctra/publishers/ledger.py`:
  - `IdempotencyLedger` backed by append-only JSONL at `PublishConfig.ledger_path` (default `.soctra_cache/publish_ledger.jsonl`).
  - Idempotency key: `f"{sha256(video_bytes)}:{platform}:{sha256(normalized_caption)}"`.
  - Status lifecycle: `in_flight` -> `drafted` | `staged` | `published` | `failed` | `blocked`.
  - Duplicate guard: refuses to re-run if latest status for `(key)` is `in_flight`, `drafted`, `staged`, or `published` (unless explicitly overridden for a new caption/video).
  - Daily quota guard: enforces `PublishConfig.max_posts_per_day` (default `2`) per platform per UTC calendar day across `drafted`, `staged`, and `published` entries.
  - Anomaly circuit breaker: if any driver raises `PublishBlockedError` (HTTP 401/403, `challenge_required`, Captcha, checkpoint, or DOM anomaly), marks the entry `blocked` and halts immediately without retrying.
  - Randomized jitter helper `apply_jitter(min_sec, max_sec, sleep_fn=time.sleep)` between multi-platform targets.
- `soctra/publishers/tiktok.py` (`TikTokPublisher`):
  - Drivers:
    - `api_draft` (default): Official TikTok Content Posting API **Upload to Drafts / Inbox** (`POST https://open.tiktokapis.com/v2/post/publish/inbox/video/init/` + chunked `PUT` to returned `upload_url`). Zero-cost, requires no Direct Post app audit; delivers video straight to the user's TikTok App Inbox for final review & publish.
    - `browser_stage`: Local-supervised staging pointing to `https://www.tiktok.com/tiktokstudio/upload` with formatted caption and dedicated browser profile path; never clicks Post and never bypasses CAPTCHAs.
  - Preflight: verifies `.mp4` file exists & non-empty, size <= 4 GB, caption <= 2200 chars.
- `soctra/publishers/instagram.py` (`InstagramPublisher`):
  - Drivers:
    - `graph_dev` (default): Official Meta Graph API Reels container flow (`POST /{ig_user_id}/media` with `media_type=REELS`, `video_url=<public_url>`, `caption=...` -> poll `GET /{container_id}?fields=status_code` until `FINISHED` -> `POST /{ig_user_id}/media_publish` ONLY in `publish_live` with explicit approval; `publish_draft` stops after container `FINISHED` and returns `container_id` so nothing goes public automatically).
    - `browser_stage`: Local-supervised staging payload for Meta Business Suite / Instagram Reels composer when no public `media_url` or Graph token is configured.
  - Explicitly forbids unofficial private-API scraping (`instagrapi`) to prevent account bans.
  - Preflight: verifies `.mp4` exists & non-empty, size <= 300 MB, caption <= 2200 chars, and `media_url` is an `https://` URL when using `graph_dev`.
- `soctra/publishers/x_twitter.py` (`XPublisher`):
  - Drivers:
    - `browser_stage` (default, `$0`): Prepares a validated 280-char post payload and dedicated browser profile staging instructions for `https://x.com/compose/post`. Stops before clicking Post.
    - `api_v2` (optional): Official X API v2 chunked media upload (`INIT` -> `APPEND` -> `FINALIZE` -> `STATUS` polling) + `POST https://api.x.com/2/tweets` for users who opt into X pay-per-use API credits. `publish_draft` validates and stops before `POST /2/tweets` (X has no public draft API).
  - Preflight: verifies `.mp4` exists & non-empty, size <= 512 MB, formatted text <= 280 chars.
- `soctra/publishers/reddit.py` (`RedditPublisher`):
  - Drivers:
    - `browser_stage` (default, `$0`): Validates subreddit name, title (<= 300 chars), optional flair, and builds a human-supervised staging payload (`https://www.reddit.com/r/<subreddit>/submit`) so the user picks required subreddit flair and clicks Post without triggering Reddit's Responsible Builder Policy restrictions.
    - `praw` (optional, lazy-imported): Official Reddit OAuth submission via `praw` when user provides approved client credentials (`SOCTRA_REDDIT_CLIENT_ID`, `SOCTRA_REDDIT_CLIENT_SECRET`, `SOCTRA_REDDIT_REFRESH_TOKEN` or username/password) and explicit `flair_id` if required. Never hard-required at import time.
  - Preflight: verifies `.mp4` exists & non-empty, non-empty `subreddit` (stripped of leading `r/`), non-empty `title` <= 300 chars.
- `soctra/publishers/__init__.py`:
  - `PUBLISHER_REGISTRY`, `get_publisher(platform, config=None, secrets=None, driver=None)`.
  - `publish_all(video_path, metadata, targets, *, config=None, secrets=None, ledger=None, dry_run=False, live=False, approved=False, sleep_fn=None) -> list[PublishReceipt]`.

## Configuration (`soctra.toml` -> `PublishConfig`)
Non-secret `[publish]` section in `soctra/models.py` & `soctra/config.py`:
- `draft_only: bool = True`
- `max_posts_per_day: int = 2`
- `min_jitter_sec: int = 45`
- `max_jitter_sec: int = 120`
- `ledger_path: Path = Path(".soctra_cache/publish_ledger.jsonl")`
- `browser_profile_dir: Path = Path(".soctra_cache/browser_profile")`
- `tiktok_driver: str = "api_draft"` (`"api_draft"` | `"browser_stage"`)
- `ig_driver: str = "graph_dev"` (`"graph_dev"` | `"browser_stage"`)
- `x_driver: str = "browser_stage"` (`"browser_stage"` | `"api_v2"`)
- `reddit_driver: str = "browser_stage"` (`"browser_stage"` | `"praw"`)

Validation rules:
- `max_posts_per_day >= 1`
- `0 <= min_jitter_sec <= max_jitter_sec`
- Each driver must be in its allowed set; otherwise raise `ConfigError`.

## CLI (`soctra/cli.py`)
```
soctra publish <video.mp4> --to tiktok,instagram,x,reddit \
  --caption "Caption text" \
  [--hashtags "opensource,ai"] \
  [--title "Reddit title"] \
  [--subreddit "LocalLLaMA"] \
  [--flair-id "..."] \
  [--media-url "https://..."] \
  [--dry-run] \
  [--draft | --live --yes]
```
- Defaults strictly to `--draft` (never publishes live by default).
- `--live` without `--yes` fails with `ApprovalRequiredError` (exit code 1).
- `--live --yes` also refuses if `config.publish.draft_only` is `True` unless `--allow-live` or config has `draft_only = false` — wait: if the user explicitly passes `--live --yes` on CLI, override `draft_only` for that invocation ONLY when `--yes` is explicitly present, while programmatic `publish_all(..., live=True)` enforces BOTH `approved=True` AND `config.publish.draft_only is False` (or explicit override). That way an unattended agent calling `publish_all` cannot bypass `draft_only = true` in `soctra.toml`.

## Safety Invariants
1. **Draft-First / Fail-Closed**: `draft_only = True` by default. Live publish raises `ApprovalRequiredError` unless `approved=True` AND `draft_only=False`.
2. **Idempotency**: Ledger check & `in_flight` reservation happens *before* any external HTTP call. Re-running the same `(video, platform, caption)` raises `DuplicatePublishError`.
3. **Zero Plaintext Secrets in Repo**: Secrets live in OS Keyring or `SOCTRA_*` env vars only; `redact_secret()` masks tokens in all errors and receipts.
4. **No CAPTCHA / Anti-Bot Bypass**: Any 401/403/429 challenge or checkpoint raises `PublishBlockedError`, records `blocked` in the ledger, and halts.
5. **Zero Heavy/Optional Import Failure**: `httpx>=0.27.0` is lightweight and declared in `pyproject.toml`; `keyring` and `praw` are strictly optional and lazy-imported so CI (`pip install -e ".[dev]"`) passes with zero extra services.

## Test Plan (`tests/test_publishers.py`)
1. `PublishConfig` defaults, TOML loading, and invalid driver / quota / jitter validation errors.
2. `SecretStore` environment variable lookup, missing-keyring graceful fallback, and token redaction.
3. `IdempotencyLedger` deterministic key computation, duplicate blocking (`in_flight`, `drafted`, `published`), retry allowed after `failed`, daily quota enforcement, and `blocked` circuit breaker.
4. `TikTokPublisher`: preflight checks, mocked `httpx` `api_draft` init + PUT upload flow, 401/403 -> `PublishBlockedError`, and `browser_stage` fallback.
5. `InstagramPublisher`: preflight checks (`media_url` required for `graph_dev`), mocked `httpx` container creation + polling `FINISHED` (draft stops before `media_publish`; live calls `media_publish` only when approved), and `browser_stage` fallback.
6. `XPublisher`: 280-char preflight limit, default `browser_stage`, and mocked `api_v2` chunked upload (`INIT`/`APPEND`/`FINALIZE` + `POST /2/tweets`).
7. `RedditPublisher`: subreddit & title preflight validation, default `browser_stage`, and `praw` missing-dependency `ToolMissingError`.
8. `publish_all` orchestrator: `--dry-run`, `draft_only=True` blocking `live=True`, randomized jitter invocation via fake `sleep_fn`, and halting on circuit breaker.
9. CLI `soctra publish`: `--dry-run` exit 0, `--live` without `--yes` exit 1 (`ApprovalRequiredError`), and backward compatibility with existing `tests/test_publish.py`.
