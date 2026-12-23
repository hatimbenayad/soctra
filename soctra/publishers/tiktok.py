from __future__ import annotations

from pathlib import Path
from typing import Any

import httpx

from soctra.models import NetworkError, PublishConfig, SoctraError
from soctra.publish import ApprovalRequiredError, TIKTOK_MAX_CAPTION_LEN, TIKTOK_UPLOAD_URL
from soctra.publishers.base import (
    BasePublisher,
    PreflightResult,
    PublishBlockedError,
    PublishMetadata,
    PublishReceipt,
    validate_video_file,
)
from soctra.publishers.secrets import SecretStore

TIKTOK_MAX_VIDEO_BYTES = 4 * 1024 * 1024 * 1024  # 4 GB
TIKTOK_INBOX_INIT_URL = "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/"


def _check_http_block(response: httpx.Response, platform: str) -> None:
    if response.status_code in {401, 403, 429}:
        raise PublishBlockedError(
            f"{platform} returned HTTP {response.status_code} (auth/rate/security block). "
            "Halting immediately without retrying."
        )
    if response.status_code >= 400:
        raise NetworkError(f"{platform} API error HTTP {response.status_code}: {response.text[:240]}")


class TikTokPublisher(BasePublisher):
    """TikTok publisher supporting official MEDIA_UPLOAD Inbox Drafts (`api_draft`) and `browser_stage`."""

    platform = "tiktok"

    def __init__(
        self,
        config: PublishConfig | None = None,
        secrets: SecretStore | None = None,
        driver: str | None = None,
        client: httpx.Client | None = None,
    ) -> None:
        self.config = config or PublishConfig()
        self.secrets = secrets or SecretStore()
        self.driver_name = driver or self.config.tiktok_driver
        self._client = client

    def preflight(self, video_path: Path, metadata: PublishMetadata) -> PreflightResult:
        issues = validate_video_file(video_path, max_bytes=TIKTOK_MAX_VIDEO_BYTES)
        warnings: list[str] = []

        formatted = metadata.formatted_caption()
        if not formatted:
            issues.append("TikTok caption cannot be empty.")
        elif len(formatted) > TIKTOK_MAX_CAPTION_LEN:
            issues.append(f"TikTok caption length {len(formatted)} exceeds {TIKTOK_MAX_CAPTION_LEN} chars.")

        if self.driver_name == "api_draft":
            if not self.secrets.get("tiktok", "access_token"):
                issues.append(
                    "Missing TikTok OAuth token (SOCTRA_TIKTOK_ACCESS_TOKEN) for driver 'api_draft'. "
                    "Set the token or switch [publish].tiktok_driver = 'browser_stage'."
                )
        elif self.driver_name == "browser_stage":
            warnings.append(
                "Using local browser_stage: video and caption will be prepared for manual final upload at TikTok Studio."
            )
        else:
            issues.append(f"Unknown TikTok driver '{self.driver_name}'.")

        return PreflightResult(
            platform=self.platform,
            driver=self.driver_name,
            ok=not issues,
            issues=issues,
            warnings=warnings,
        )

    def _upload_inbox_draft(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        token = self.secrets.require("tiktok", "access_token")
        path = Path(video_path)
        size = path.stat().st_size
        formatted = metadata.formatted_caption(max_len=TIKTOK_MAX_CAPTION_LEN)

        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json; charset=UTF-8",
        }
        payload: dict[str, Any] = {
            "source_info": {
                "source": "FILE_UPLOAD",
                "video_size": size,
                "chunk_size": size,
                "total_chunk_count": 1,
            }
        }

        own_client = self._client is None
        client = self._client or httpx.Client(timeout=120.0)
        try:
            init_resp = client.post(TIKTOK_INBOX_INIT_URL, headers=headers, json=payload)
            _check_http_block(init_resp, "TikTok")
            body = init_resp.json()
            err = body.get("error") or {}
            if err.get("code") and err.get("code") != "ok":
                code = str(err.get("code"))
                msg = str(err.get("message", "Unknown TikTok API error"))
                if "access_token" in code.lower() or "spam" in code.lower() or "rate" in code.lower():
                    raise PublishBlockedError(f"TikTok API blocked ({code}): {msg}")
                raise NetworkError(f"TikTok init failed ({code}): {msg}")

            data = body.get("data") or {}
            publish_id = str(data.get("publish_id", ""))
            upload_url = str(data.get("upload_url", ""))
            if not upload_url:
                raise NetworkError("TikTok init response did not return an upload_url.")

            video_bytes = path.read_bytes()
            put_headers = {
                "Content-Type": "video/mp4",
                "Content-Length": str(size),
                "Content-Range": f"bytes 0-{size - 1}/{size}",
            }
            put_resp = client.put(upload_url, headers=put_headers, content=video_bytes)
            _check_http_block(put_resp, "TikTok")
        finally:
            if own_client:
                client.close()

        return PublishReceipt(
            platform=self.platform,
            driver="api_draft",
            status="drafted",
            remote_id=publish_id or None,
            url=TIKTOK_UPLOAD_URL,
            message="Uploaded video to TikTok App Inbox (Drafts). Open TikTok mobile app to finalize and post.",
            details={
                "video_path": str(path),
                "formatted_caption": formatted,
            },
        )

    def _stage_browser(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        formatted = metadata.formatted_caption(max_len=TIKTOK_MAX_CAPTION_LEN)
        return PublishReceipt(
            platform=self.platform,
            driver="browser_stage",
            status="staged",
            url=TIKTOK_UPLOAD_URL,
            message="Staged TikTok Studio upload package for human-supervised browser posting.",
            details={
                "video_path": str(Path(video_path)),
                "formatted_caption": formatted,
                "browser_profile_dir": str(self.config.browser_profile_dir),
            },
        )

    def publish_draft(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"TikTok preflight failed: {'; '.join(check.issues)}")
        if self.driver_name == "api_draft":
            return self._upload_inbox_draft(video_path, metadata)
        return self._stage_browser(video_path, metadata)

    def publish_live(
        self,
        video_path: Path,
        metadata: PublishMetadata,
        *,
        approved: bool = False,
    ) -> PublishReceipt:
        if not approved:
            raise ApprovalRequiredError(
                "TikTok live publishing requires explicit human approval (approved=True)."
            )
        raise SoctraError(
            "Direct public posting via TikTok API requires an audited Direct Post app. "
            "Use publish_draft() to upload safely to your TikTok Inbox (api_draft) or stage in TikTok Studio."
        )
