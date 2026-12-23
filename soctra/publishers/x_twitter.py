from __future__ import annotations

import base64
from pathlib import Path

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

X_MAX_VIDEO_BYTES = 512 * 1024 * 1024  # 512 MB
X_MAX_POST_LEN = 280
X_COMPOSE_URL = "https://x.com/compose/post"
X_MEDIA_INIT_URL = "https://api.x.com/2/media/upload/initialize"
X_MEDIA_APPEND_URL = "https://api.x.com/2/media/upload/{media_id}/append"
X_MEDIA_FINALIZE_URL = "https://api.x.com/2/media/upload/{media_id}/finalize"
X_TWEETS_URL = "https://api.x.com/2/tweets"
X_CHUNK_BYTES = 4 * 1024 * 1024  # 4 MB chunks


def _check_x_response(response: httpx.Response) -> dict:
    if response.status_code in {401, 403, 429}:
        raise PublishBlockedError(
            f"X API returned HTTP {response.status_code} (auth/rate/credits block). "
            "Halting immediately without retrying."
        )
    if response.status_code >= 400:
        raise NetworkError(f"X API error HTTP {response.status_code}: {response.text[:240]}")
    if not response.content:
        return {}
    return response.json()


class XPublisher(BasePublisher):
    """X (Twitter) publisher defaulting to $0 `browser_stage`, with optional `api_v2` driver."""

    platform = "x"

    def __init__(
        self,
        config: PublishConfig | None = None,
        secrets: SecretStore | None = None,
        driver: str | None = None,
        client: httpx.Client | None = None,
    ) -> None:
        self.config = config or PublishConfig()
        self.secrets = secrets or SecretStore()
        self.driver_name = driver or self.config.x_driver
        self._client = client

    def preflight(self, video_path: Path, metadata: PublishMetadata) -> PreflightResult:
        issues = validate_video_file(video_path, max_bytes=X_MAX_VIDEO_BYTES)
        warnings: list[str] = []

        formatted = metadata.formatted_caption()
        if not formatted:
            issues.append("X post text cannot be empty.")
        elif len(formatted) > X_MAX_POST_LEN:
            issues.append(f"X post length {len(formatted)} exceeds {X_MAX_POST_LEN} characters.")

        if self.driver_name == "browser_stage":
            warnings.append(
                "Using $0 local browser_stage: composer payload will be staged at x.com/compose/post for human click."
            )
        elif self.driver_name == "api_v2":
            if not self.secrets.get("x", "access_token"):
                issues.append(
                    "Missing X OAuth 2.0 user token (SOCTRA_X_ACCESS_TOKEN) for driver 'api_v2'. "
                    "Set the token or keep default [publish].x_driver = 'browser_stage'."
                )
            warnings.append("X API v2 uses pay-per-use developer credits per request.")
        else:
            issues.append(f"Unknown X driver '{self.driver_name}'.")

        return PreflightResult(
            platform=self.platform,
            driver=self.driver_name,
            ok=not issues,
            issues=issues,
            warnings=warnings,
        )

    def _upload_media_v2(self, client: httpx.Client, token: str, video_path: Path) -> str:
        path = Path(video_path)
        raw = path.read_bytes()
        headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}

        init_resp = client.post(
            X_MEDIA_INIT_URL,
            headers=headers,
            json={
                "media_type": "video/mp4",
                "total_bytes": len(raw),
                "media_category": "tweet_video",
            },
        )
        init_data = _check_x_response(init_resp)
        media_id = str((init_data.get("data") or {}).get("id") or init_data.get("media_id_string") or "")
        if not media_id:
            raise NetworkError("X media initialize did not return a media_id.")

        segment_index = 0
        for offset in range(0, len(raw), X_CHUNK_BYTES):
            chunk = raw[offset : offset + X_CHUNK_BYTES]
            append_resp = client.post(
                X_MEDIA_APPEND_URL.format(media_id=media_id),
                headers=headers,
                json={
                    "segment_index": segment_index,
                    "media": base64.b64encode(chunk).decode("ascii"),
                },
            )
            _check_x_response(append_resp)
            segment_index += 1

        fin_resp = client.post(X_MEDIA_FINALIZE_URL.format(media_id=media_id), headers=headers)
        _check_x_response(fin_resp)
        return media_id

    def _stage_browser(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        formatted = metadata.formatted_caption(max_len=X_MAX_POST_LEN)
        return PublishReceipt(
            platform=self.platform,
            driver="browser_stage",
            status="staged",
            url=X_COMPOSE_URL,
            message="Staged X composer payload for human-supervised posting (zero API cost).",
            details={
                "video_path": str(Path(video_path)),
                "text": formatted,
                "browser_profile_dir": str(self.config.browser_profile_dir),
            },
        )

    def publish_draft(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"X preflight failed: {'; '.join(check.issues)}")
        if self.driver_name == "browser_stage":
            return self._stage_browser(video_path, metadata)

        token = self.secrets.require("x", "access_token")
        own_client = self._client is None
        client = self._client or httpx.Client(timeout=120.0)
        try:
            media_id = self._upload_media_v2(client, token, video_path)
        finally:
            if own_client:
                client.close()

        return PublishReceipt(
            platform=self.platform,
            driver="api_v2",
            status="drafted",
            remote_id=media_id,
            url=X_COMPOSE_URL,
            message=(
                f"Uploaded video media_id={media_id} to X API v2. "
                "Stopped before POST /2/tweets because draft mode is active."
            ),
            details={"media_id": media_id, "text": metadata.formatted_caption(max_len=X_MAX_POST_LEN)},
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
                "X live publishing requires explicit human approval (approved=True)."
            )
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"X preflight failed: {'; '.join(check.issues)}")
        if self.driver_name == "browser_stage":
            return self._stage_browser(video_path, metadata)

        token = self.secrets.require("x", "access_token")
        formatted = metadata.formatted_caption(max_len=X_MAX_POST_LEN)
        own_client = self._client is None
        client = self._client or httpx.Client(timeout=120.0)
        try:
            media_id = self._upload_media_v2(client, token, video_path)
            tweet_resp = client.post(
                X_TWEETS_URL,
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                json={"text": formatted, "media": {"media_ids": [media_id]}},
            )
            tweet_data = _check_x_response(tweet_resp)
            tweet_id = str((tweet_data.get("data") or {}).get("id", ""))
        finally:
            if own_client:
                client.close()

        return PublishReceipt(
            platform=self.platform,
            driver="api_v2",
            status="published",
            remote_id=tweet_id or media_id,
            url=f"https://x.com/i/status/{tweet_id}" if tweet_id else X_COMPOSE_URL,
            message=f"Published video post to X via official API v2 (tweet_id={tweet_id}).",
            details={"media_id": media_id, "tweet_id": tweet_id},
        )
