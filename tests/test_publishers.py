from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import httpx
import pytest

from soctra.cli import main as cli_main
from soctra.config import load_config
from soctra.models import ConfigError, PublishConfig, SoctraError, ToolMissingError
from soctra.publish import ApprovalRequiredError
from soctra.publishers import (
    DailyQuotaExceededError,
    DuplicatePublishError,
    IdempotencyLedger,
    InstagramPublisher,
    PublishBlockedError,
    PublishMetadata,
    RedditPublisher,
    SecretStore,
    TikTokPublisher,
    XPublisher,
    apply_jitter,
    compute_idempotency_key,
    get_publisher,
    publish_all,
    redact_secret,
)


def _make_video(tmp_path: Path, name: str = "demo.mp4", content: bytes = b"fake-mp4-bytes-12345") -> Path:
    video = tmp_path / name
    video.write_bytes(content)
    return video


def test_publish_config_defaults_and_toml_validation(tmp_path: Path) -> None:
    cfg = load_config()
    assert cfg.publish.draft_only is True
    assert cfg.publish.max_posts_per_day == 2
    assert cfg.publish.tiktok_driver == "api_draft"
    assert cfg.publish.ig_driver == "graph_dev"
    assert cfg.publish.x_driver == "browser_stage"
    assert cfg.publish.reddit_driver == "browser_stage"

    toml_file = tmp_path / "soctra.toml"
    toml_file.write_text(
        """
[publish]
draft_only = false
max_posts_per_day = 3
min_jitter_sec = 10
max_jitter_sec = 20
tiktok_driver = "browser_stage"
ig_driver = "browser_stage"
x_driver = "api_v2"
reddit_driver = "praw"
""".strip(),
        encoding="utf-8",
    )
    loaded = load_config(toml_file)
    assert loaded.publish.draft_only is False
    assert loaded.publish.max_posts_per_day == 3
    assert loaded.publish.x_driver == "api_v2"

    bad_toml = tmp_path / "bad.toml"
    bad_toml.write_text('[publish]\ntiktok_driver = "instagrapi"\n', encoding="utf-8")
    with pytest.raises(ConfigError, match="tiktok_driver"):
        load_config(bad_toml)

    bad_jitter = tmp_path / "bad_jitter.toml"
    bad_jitter.write_text("[publish]\nmin_jitter_sec = 90\nmax_jitter_sec = 30\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="max_jitter_sec"):
        load_config(bad_jitter)


def test_secret_store_env_fallback_and_redaction() -> None:
    store = SecretStore(
        environ={"SOCTRA_TIKTOK_ACCESS_TOKEN": "tok_live_987654321"},
        use_keyring=False,
    )
    assert store.get("tiktok", "access_token") == "tok_live_987654321"
    assert store.get("instagram", "access_token") is None
    with pytest.raises(ConfigError, match="SOCTRA_INSTAGRAM_ACCESS_TOKEN"):
        store.require("instagram", "access_token")

    assert redact_secret("tok_live_987654321") == "tok...321"
    assert redact_secret("short") == "***"
    assert redact_secret(None) == "<unset>"


def test_idempotency_ledger_duplicates_quota_and_retry_after_failure(tmp_path: Path) -> None:
    video = _make_video(tmp_path)
    ledger = IdempotencyLedger(tmp_path / "ledger.jsonl")
    now = datetime(2026, 6, 1, 12, 0, 0, tzinfo=timezone.utc)

    key1 = compute_idempotency_key(video, "tiktok", "Hello world #soctra")
    assert key1 == compute_idempotency_key(video, "tiktok", "  Hello   world #soctra ")

    # Reserve and finish #1
    ledger.check_and_reserve(
        idempotency_key=key1,
        platform="tiktok",
        driver="api_draft",
        video_path=video,
        max_posts_per_day=2,
        now=now,
    )
    # While in_flight, duplicate must be blocked
    with pytest.raises(DuplicatePublishError):
        ledger.check_and_reserve(
            idempotency_key=key1,
            platform="tiktok",
            driver="api_draft",
            video_path=video,
            max_posts_per_day=2,
            now=now,
        )

    ledger.record_outcome(
        idempotency_key=key1,
        platform="tiktok",
        driver="api_draft",
        status="drafted",
        video_path=video,
        now=now,
    )
    assert ledger.count_today("tiktok", now=now) == 1

    # Duplicate after drafted must stay blocked
    with pytest.raises(DuplicatePublishError):
        ledger.check_and_reserve(
            idempotency_key=key1,
            platform="tiktok",
            driver="api_draft",
            video_path=video,
            max_posts_per_day=2,
            now=now,
        )

    # Failed entry can be retried
    key2 = compute_idempotency_key(video, "tiktok", "Second caption")
    ledger.check_and_reserve(
        idempotency_key=key2,
        platform="tiktok",
        driver="api_draft",
        video_path=video,
        max_posts_per_day=2,
        now=now,
    )
    ledger.record_outcome(
        idempotency_key=key2,
        platform="tiktok",
        driver="api_draft",
        status="failed",
        video_path=video,
        now=now,
    )
    # Retry succeeds and reaches daily quota (2/2)
    ledger.check_and_reserve(
        idempotency_key=key2,
        platform="tiktok",
        driver="api_draft",
        video_path=video,
        max_posts_per_day=2,
        now=now,
    )
    ledger.record_outcome(
        idempotency_key=key2,
        platform="tiktok",
        driver="api_draft",
        status="published",
        video_path=video,
        now=now,
    )
    assert ledger.count_today("tiktok", now=now) == 2

    # Third post today hits DailyQuotaExceededError
    key3 = compute_idempotency_key(video, "tiktok", "Third caption")
    with pytest.raises(DailyQuotaExceededError):
        ledger.check_and_reserve(
            idempotency_key=key3,
            platform="tiktok",
            driver="api_draft",
            video_path=video,
            max_posts_per_day=2,
            now=now,
        )


def test_tiktok_api_draft_upload_and_auth_circuit_breaker(tmp_path: Path) -> None:
    video = _make_video(tmp_path)
    calls: list[tuple[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append((request.method, str(request.url)))
        if request.url.path.endswith("/inbox/video/init/"):
            return httpx.Response(
                200,
                json={
                    "data": {
                        "publish_id": "pub_12345",
                        "upload_url": "https://upload.tiktokapis.com/chunk/1",
                    },
                    "error": {"code": "ok", "message": ""},
                },
            )
        if str(request.url) == "https://upload.tiktokapis.com/chunk/1":
            assert request.headers["Content-Type"] == "video/mp4"
            return httpx.Response(201, content=b"")
        return httpx.Response(404)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    secrets = SecretStore(environ={"SOCTRA_TIKTOK_ACCESS_TOKEN": "tt_secret_token"}, use_keyring=False)
    pub = TikTokPublisher(secrets=secrets, driver="api_draft", client=client)

    receipt = pub.publish_draft(video, PublishMetadata(caption="Local AI demo", hashtags=["soctra"]))
    assert receipt.status == "drafted"
    assert receipt.remote_id == "pub_12345"
    assert len(calls) == 2

    # 401 must raise PublishBlockedError
    blocked_client = httpx.Client(
        transport=httpx.MockTransport(lambda req: httpx.Response(401, json={"error": {"code": "access_token_invalid"}}))
    )
    blocked_pub = TikTokPublisher(secrets=secrets, driver="api_draft", client=blocked_client)
    with pytest.raises(PublishBlockedError):
        blocked_pub.publish_draft(video, PublishMetadata(caption="Test"))


def test_instagram_graph_dev_draft_vs_live_and_preflight(tmp_path: Path) -> None:
    video = _make_video(tmp_path)
    secrets = SecretStore(
        environ={
            "SOCTRA_INSTAGRAM_ACCESS_TOKEN": "ig_token_123",
            "SOCTRA_INSTAGRAM_USER_ID": "178414000001",
        },
        use_keyring=False,
    )

    # Missing media_url fails preflight for graph_dev
    pub_no_url = InstagramPublisher(secrets=secrets, driver="graph_dev")
    pf = pub_no_url.preflight(video, PublishMetadata(caption="Reel test"))
    assert pf.ok is False
    assert any("media_url" in issue for issue in pf.issues)

    poll_count = {"n": 0}
    endpoints: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        endpoints.append(f"{request.method} {request.url.path}")
        if request.url.path.endswith("/178414000001/media"):
            return httpx.Response(200, json={"id": "cont_999"})
        if request.url.path.endswith("/cont_999"):
            poll_count["n"] += 1
            status = "IN_PROGRESS" if poll_count["n"] == 1 else "FINISHED"
            return httpx.Response(200, json={"status_code": status})
        if request.url.path.endswith("/178414000001/media_publish"):
            return httpx.Response(200, json={"id": "ig_media_777"})
        return httpx.Response(404)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    pub = InstagramPublisher(
        secrets=secrets,
        driver="graph_dev",
        client=client,
        sleep_fn=lambda _: None,
    )
    meta = PublishMetadata(caption="Local Reels", media_url="https://example.com/demo.mp4")

    # Draft stops before media_publish
    draft_receipt = pub.publish_draft(video, meta)
    assert draft_receipt.status == "drafted"
    assert draft_receipt.remote_id == "cont_999"
    assert not any("media_publish" in ep for ep in endpoints)

    # Live without approval fails closed
    with pytest.raises(ApprovalRequiredError):
        pub.publish_live(video, meta, approved=False)

    # Live with approval publishes
    poll_count["n"] = 1
    live_receipt = pub.publish_live(video, meta, approved=True)
    assert live_receipt.status == "published"
    assert live_receipt.remote_id == "ig_media_777"
    assert any("media_publish" in ep for ep in endpoints)


def test_x_preflight_browser_stage_and_api_v2(tmp_path: Path) -> None:
    video = _make_video(tmp_path)
    pub_stage = XPublisher(driver="browser_stage")

    # Over 280 chars fails preflight
    pf = pub_stage.preflight(video, PublishMetadata(caption="x" * 281))
    assert pf.ok is False

    staged = pub_stage.publish_draft(video, PublishMetadata(caption="Built locally with Soctra"))
    assert staged.status == "staged"
    assert staged.url == "https://x.com/compose/post"

    # Optional api_v2 mocked chunked flow
    steps: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        steps.append(request.url.path)
        if request.url.path.endswith("/initialize"):
            return httpx.Response(200, json={"data": {"id": "media_555"}})
        if request.url.path.endswith("/append"):
            return httpx.Response(204)
        if request.url.path.endswith("/finalize"):
            return httpx.Response(200, json={"data": {"id": "media_555"}})
        if request.url.path.endswith("/2/tweets"):
            return httpx.Response(201, json={"data": {"id": "tweet_888"}})
        return httpx.Response(404)

    secrets = SecretStore(environ={"SOCTRA_X_ACCESS_TOKEN": "x_tok_123"}, use_keyring=False)
    pub_api = XPublisher(secrets=secrets, driver="api_v2", client=httpx.Client(transport=httpx.MockTransport(handler)))

    live_receipt = pub_api.publish_live(video, PublishMetadata(caption="Soctra v0.9"), approved=True)
    assert live_receipt.status == "published"
    assert live_receipt.remote_id == "tweet_888"
    assert live_receipt.url == "https://x.com/i/status/tweet_888"
    assert len(steps) == 4


def test_reddit_preflight_browser_stage_and_missing_praw(tmp_path: Path) -> None:
    video = _make_video(tmp_path)
    pub = RedditPublisher(driver="browser_stage")

    # Missing subreddit & title fails preflight
    pf = pub.preflight(video, PublishMetadata(caption="body"))
    assert pf.ok is False
    assert len(pf.issues) == 2

    staged = pub.publish_draft(
        video,
        PublishMetadata(caption="Open-source local video engine", title="I built Soctra", subreddit="r/LocalLLaMA"),
    )
    assert staged.status == "staged"
    assert staged.url == "https://www.reddit.com/r/LocalLLaMA/submit"
    assert staged.details["subreddit"] == "LocalLLaMA"

    # Optional praw driver raises ToolMissingError cleanly when praw is not installed
    secrets = SecretStore(
        environ={
            "SOCTRA_REDDIT_CLIENT_ID": "cid",
            "SOCTRA_REDDIT_CLIENT_SECRET": "csec",
            "SOCTRA_REDDIT_REFRESH_TOKEN": "rtok",
        },
        use_keyring=False,
    )
    pub_praw = RedditPublisher(secrets=secrets, driver="praw")
    with pytest.raises(ToolMissingError, match="praw"):
        pub_praw.publish_live(
            video,
            PublishMetadata(caption="desc", title="Title", subreddit="opensource"),
            approved=True,
        )


def test_publish_all_orchestrator_jitter_draft_only_and_cli(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    video = _make_video(tmp_path)
    cfg = PublishConfig(
        draft_only=True,
        max_posts_per_day=2,
        min_jitter_sec=10,
        max_jitter_sec=20,
        ledger_path=tmp_path / "publish_ledger.jsonl",
        tiktok_driver="browser_stage",
        ig_driver="browser_stage",
        x_driver="browser_stage",
        reddit_driver="browser_stage",
    )
    meta = PublishMetadata(
        caption="Local AI video engine",
        hashtags=["opensource"],
        title="Soctra local AI video engine",
        subreddit="LocalLLaMA",
    )

    # Live blocked when draft_only=True
    with pytest.raises(ApprovalRequiredError, match="draft_only"):
        publish_all(video, meta, ["x"], config=cfg, live=True, approved=True)

    # Multi-platform draft stages all 4 platforms and applies jitter between targets
    sleeps: list[float] = []
    receipts = publish_all(
        video,
        meta,
        ["tiktok", "instagram", "x", "reddit"],
        config=cfg,
        sleep_fn=sleeps.append,
    )
    assert len(receipts) == 4
    assert all(r.status == "staged" for r in receipts)
    assert len(sleeps) == 3  # applied between targets 2, 3, and 4
    assert all(10.0 <= s <= 20.0 for s in sleeps)

    # Re-running same video + caption is blocked by IdempotencyLedger
    with pytest.raises(DuplicatePublishError):
        publish_all(video, meta, ["x"], config=cfg, sleep_fn=lambda _: None)

    # CLI dry-run succeeds with exit code 0
    rc = cli_main(
        [
            "publish",
            str(video),
            "--to",
            "x,reddit",
            "--caption",
            "Dry run test",
            "--title",
            "Dry run title",
            "--subreddit",
            "opensource",
            "--dry-run",
        ]
    )
    assert rc == 0
    out = capsys.readouterr().out
    assert "[x:browser_stage] DRY_RUN" in out
    assert "[reddit:browser_stage] DRY_RUN" in out

    # CLI --live without --yes fails closed with exit code 1
    rc_blocked = cli_main(
        [
            "publish",
            str(video),
            "--to",
            "x",
            "--caption",
            "Blocked live",
            "--live",
        ]
    )
    assert rc_blocked == 1
    err = capsys.readouterr().err
    assert "Publish failed" in err

    # Unknown platform raises ConfigError
    with pytest.raises(ConfigError):
        get_publisher("myspace")

    # apply_jitter with max_sec=0 returns 0 without sleeping
    assert apply_jitter(0, 0, sleep_fn=lambda _: pytest.fail("should not sleep")) == 0.0
