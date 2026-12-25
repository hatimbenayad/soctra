from __future__ import annotations

import time
from pathlib import Path
from typing import Callable

import httpx

from soctra.models import NetworkError, PublishConfig, SoctraError
from soctra.publish import ApprovalRequiredError
from soctra.publishers.base import (
    BasePublisher,
    PreflightResult,
    PublishBlockedError,
    PublishMetadata,
    PublishReceipt,
    validate_video_file,
)
from soctra.publishers.secrets import SecretStore

IG_MAX_VIDEO_BYTES = 300 * 1024 * 1024  # 300 MB
IG_MAX_CAPTION_LEN = 2200
IG_GRAPH_BASE = "https://graph.facebook.com/v21.0"
IG_COMPOSER_URL = "https://business.facebook.com/latest/reels_composer"


def _check_ig_response(response: httpx.Response) -> dict:
    if response.status_code in {401, 403, 429}:
        raise PublishBlockedError(
            f"Instagram Graph API returned HTTP {response.status_code} (auth/rate/checkpoint block). "
            "Halting immediately without retrying."
        )
    data = response.json()
    if response.status_code >= 400 or "error" in data:
        err = data.get("error") or {}
        code = err.get("code")
        msg = str(err.get("message", response.text[:240]))
        if code in {190, 4, 17, 368} or "challenge" in msg.lower():
            raise PublishBlockedError(f"Instagram Graph API blocked (code={code}): {msg}")
        raise NetworkError(f"Instagram Graph API error (code={code}): {msg}")
    return data


class InstagramPublisher(BasePublisher):
    """Instagram Reels publisher using official Meta Graph API (`graph_dev`) or `browser_stage`.

    Never uses unofficial private-API libraries (`instagrapi`) to avoid account bans.
    """

    platform = "instagram"

    def __init__(
        self,
        config: PublishConfig | None = None,
        secrets: SecretStore | None = None,
        driver: str | None = None,
        client: httpx.Client | None = None,
        sleep_fn: Callable[[float], None] | None = None,
        poll_interval_sec: float = 3.0,
        max_poll_attempts: int = 20,
    ) -> None:
        self.config = config or PublishConfig()
        self.secrets = secrets or SecretStore()
        self.driver_name = driver or self.config.ig_driver
        self._client = client
        self._sleep = sleep_fn or time.sleep
        self._poll_interval_sec = poll_interval_sec
        self._max_poll_attempts = max_poll_attempts

    def preflight(self, video_path: Path, metadata: PublishMetadata) -> PreflightResult:
        issues = validate_video_file(video_path, max_bytes=IG_MAX_VIDEO_BYTES)
        warnings: list[str] = []

        formatted = metadata.formatted_caption()
        if len(formatted) > IG_MAX_CAPTION_LEN:
            issues.append(f"Instagram caption length {len(formatted)} exceeds {IG_MAX_CAPTION_LEN} chars.")

        if self.driver_name == "graph_dev":
            if not self.secrets.get("instagram", "access_token"):
                issues.append(
                    "Missing Instagram Graph API token (SOCTRA_INSTAGRAM_ACCESS_TOKEN) for driver 'graph_dev'."
                )
            if not self.secrets.get("instagram", "user_id"):
                issues.append(
                    "Missing Instagram Business/Creator user ID (SOCTRA_INSTAGRAM_USER_ID) for driver 'graph_dev'."
                )
            if not metadata.media_url or not metadata.media_url.startswith("https://"):
                issues.append(
                    "Instagram Graph API requires a publicly reachable HTTPS 'media_url' for Reels ingestion. "
                    "Pass --media-url https://... or switch [publish].ig_driver = 'browser_stage'."
                )
        elif self.driver_name == "browser_stage":
            warnings.append(
                "Using local browser_stage: upload video and paste caption in Meta Business Suite Reels composer."
            )
        else:
            issues.append(f"Unknown Instagram driver '{self.driver_name}'.")

        return PreflightResult(
            platform=self.platform,
            driver=self.driver_name,
            ok=not issues,
            issues=issues,
            warnings=warnings,
        )

    def _create_and_wait_container(self, metadata: PublishMetadata) -> tuple[str, str, str]:
        token = self.secrets.require("instagram", "access_token")
        ig_user_id = self.secrets.require("instagram", "user_id")
        formatted = metadata.formatted_caption(max_len=IG_MAX_CAPTION_LEN)

        own_client = self._client is None
        client = self._client or httpx.Client(timeout=60.0)
        try:
            create_resp = client.post(
                f"{IG_GRAPH_BASE}/{ig_user_id}/media",
                params={
                    "media_type": "REELS",
                    "video_url": metadata.media_url,
                    "caption": formatted,
                    "access_token": token,
                },
            )
            create_data = _check_ig_response(create_resp)
            container_id = str(create_data.get("id", ""))
            if not container_id:
                raise NetworkError("Instagram Graph API did not return a media container id.")

            for _ in range(self._max_poll_attempts):
                status_resp = client.get(
                    f"{IG_GRAPH_BASE}/{container_id}",
                    params={"fields": "status_code", "access_token": token},
                )
                status_data = _check_ig_response(status_resp)
                code = str(status_data.get("status_code", "")).upper()
                if code == "FINISHED":
                    return ig_user_id, container_id, token
                if code in {"ERROR", "EXPIRED"}:
                    raise NetworkError(f"Instagram Reels container {container_id} failed with status {code}.")
                self._sleep(self._poll_interval_sec)

            raise NetworkError(
                f"Timed out waiting for Instagram container {container_id} to reach FINISHED status."
            )
        finally:
            if own_client:
                client.close()

    def _stage_browser(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        formatted = metadata.formatted_caption(max_len=IG_MAX_CAPTION_LEN)
        return PublishReceipt(
            platform=self.platform,
            driver="browser_stage",
            status="staged",
            url=IG_COMPOSER_URL,
            message="Staged Instagram Reels package for human-supervised upload via Meta Business Suite.",
            details={
                "video_path": str(Path(video_path)),
                "formatted_caption": formatted,
                "browser_profile_dir": str(self.config.browser_profile_dir),
            },
        )

    def publish_draft(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"Instagram preflight failed: {'; '.join(check.issues)}")
        if self.driver_name == "browser_stage":
            return self._stage_browser(video_path, metadata)

        _, container_id, _ = self._create_and_wait_container(metadata)
        return PublishReceipt(
            platform=self.platform,
            driver="graph_dev",
            status="drafted",
            remote_id=container_id,
            url=IG_COMPOSER_URL,
            message=(
                f"Created and validated Instagram Reels container {container_id} (status=FINISHED). "
                "Stopped before media_publish because draft mode is active."
            ),
            details={"container_id": container_id, "video_path": str(Path(video_path))},
        )

    def publish_live(
        self,
        video_path: Path,
        metadata: PublishMetadata,
        *,
        approved: bool = False,
    ) -> PublishReceipt:
        if not approved:
            raise ApprovalRequiredError(
                "Instagram live publishing requires explicit human approval (approved=True)."
            )
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"Instagram preflight failed: {'; '.join(check.issues)}")
        if self.driver_name == "browser_stage":
            return self._stage_browser(video_path, metadata)

        ig_user_id, container_id, token = self._create_and_wait_container(metadata)
        own_client = self._client is None
        client = self._client or httpx.Client(timeout=60.0)
        try:
            pub_resp = client.post(
                f"{IG_GRAPH_BASE}/{ig_user_id}/media_publish",
                params={"creation_id": container_id, "access_token": token},
            )
            pub_data = _check_ig_response(pub_resp)
            media_id = str(pub_data.get("id", ""))
        finally:
            if own_client:
                client.close()

        return PublishReceipt(
            platform=self.platform,
            driver="graph_dev",
            status="published",
            remote_id=media_id or container_id,
            url="https://www.instagram.com/",
            message=f"Published Instagram Reel via official Meta Graph API (media_id={media_id}).",
            details={"container_id": container_id, "media_id": media_id},
        )
