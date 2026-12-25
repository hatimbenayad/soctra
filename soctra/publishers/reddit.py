from __future__ import annotations

from pathlib import Path

from soctra.models import PublishConfig, SoctraError, ToolMissingError
from soctra.publish import ApprovalRequiredError
from soctra.publishers.base import (
    BasePublisher,
    PreflightResult,
    PublishMetadata,
    PublishReceipt,
    validate_video_file,
)
from soctra.publishers.secrets import SecretStore

REDDIT_MAX_VIDEO_BYTES = 1024 * 1024 * 1024  # 1 GB
REDDIT_MAX_TITLE_LEN = 300


def _clean_subreddit(name: str | None) -> str:
    if not name:
        return ""
    cleaned = name.strip()
    if cleaned.lower().startswith("r/"):
        cleaned = cleaned[2:]
    return cleaned.strip("/")


class RedditPublisher(BasePublisher):
    """Reddit publisher defaulting to human-supervised `browser_stage`, with optional `praw` driver."""

    platform = "reddit"

    def __init__(
        self,
        config: PublishConfig | None = None,
        secrets: SecretStore | None = None,
        driver: str | None = None,
    ) -> None:
        self.config = config or PublishConfig()
        self.secrets = secrets or SecretStore()
        self.driver_name = driver or self.config.reddit_driver

    def preflight(self, video_path: Path, metadata: PublishMetadata) -> PreflightResult:
        issues = validate_video_file(video_path, max_bytes=REDDIT_MAX_VIDEO_BYTES)
        warnings: list[str] = []

        subreddit = _clean_subreddit(metadata.subreddit)
        if not subreddit:
            issues.append("Reddit publishing requires a target subreddit (e.g. --subreddit LocalLLaMA).")

        title = (metadata.title or "").strip()
        if not title:
            issues.append("Reddit publishing requires a post title (e.g. --title '...').")
        elif len(title) > REDDIT_MAX_TITLE_LEN:
            issues.append(f"Reddit title length {len(title)} exceeds {REDDIT_MAX_TITLE_LEN} characters.")

        if self.driver_name == "browser_stage":
            warnings.append(
                "Using local browser_stage: review subreddit rules, select required flair, and submit manually."
            )
        elif self.driver_name == "praw":
            if not self.secrets.get("reddit", "client_id"):
                issues.append("Missing Reddit OAuth client ID (SOCTRA_REDDIT_CLIENT_ID) for driver 'praw'.")
            if not self.secrets.get("reddit", "client_secret"):
                issues.append("Missing Reddit OAuth client secret (SOCTRA_REDDIT_CLIENT_SECRET) for driver 'praw'.")
            if not self.secrets.get("reddit", "refresh_token"):
                issues.append("Missing Reddit OAuth refresh token (SOCTRA_REDDIT_REFRESH_TOKEN) for driver 'praw'.")
            if not metadata.flair_id:
                warnings.append(
                    "No flair_id provided; subreddits that require post flair will reject automated submission."
                )
        else:
            issues.append(f"Unknown Reddit driver '{self.driver_name}'.")

        return PreflightResult(
            platform=self.platform,
            driver=self.driver_name,
            ok=not issues,
            issues=issues,
            warnings=warnings,
        )

    def _stage_browser(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        subreddit = _clean_subreddit(metadata.subreddit)
        title = (metadata.title or "").strip()
        submit_url = f"https://www.reddit.com/r/{subreddit}/submit"
        return PublishReceipt(
            platform=self.platform,
            driver="browser_stage",
            status="staged",
            url=submit_url,
            message=f"Staged Reddit video submission for r/{subreddit}. Select flair and submit manually.",
            details={
                "subreddit": subreddit,
                "title": title,
                "body_comment": metadata.formatted_caption(),
                "flair_id": metadata.flair_id,
                "video_path": str(Path(video_path)),
                "browser_profile_dir": str(self.config.browser_profile_dir),
            },
        )

    def publish_draft(self, video_path: Path, metadata: PublishMetadata) -> PublishReceipt:
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"Reddit preflight failed: {'; '.join(check.issues)}")
        # Reddit's API does not expose video post drafts, so draft mode always stages safely locally.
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
                "Reddit live publishing requires explicit human approval (approved=True)."
            )
        check = self.preflight(video_path, metadata)
        if not check.ok:
            raise SoctraError(f"Reddit preflight failed: {'; '.join(check.issues)}")
        if self.driver_name == "browser_stage":
            return self._stage_browser(video_path, metadata)

        try:
            import praw  # type: ignore[import-not-found]
        except ImportError as exc:
            raise ToolMissingError(
                "Optional dependency 'praw' is not installed. "
                "Install with `pip install soctra[publish]` or use default reddit_driver='browser_stage'."
            ) from exc

        client_id = self.secrets.require("reddit", "client_id")
        client_secret = self.secrets.require("reddit", "client_secret")
        refresh_token = self.secrets.require("reddit", "refresh_token")
        user_agent = self.secrets.get("reddit", "user_agent") or "soctra-publisher/0.9 (local)"

        reddit = praw.Reddit(
            client_id=client_id,
            client_secret=client_secret,
            refresh_token=refresh_token,
            user_agent=user_agent,
        )
        subreddit_name = _clean_subreddit(metadata.subreddit)
        sub = reddit.subreddit(subreddit_name)
        submission = sub.submit_video(
            title=(metadata.title or "").strip(),
            video_path=str(Path(video_path)),
            flair_id=metadata.flair_id,
        )
        submission_id = str(getattr(submission, "id", ""))
        permalink = str(getattr(submission, "permalink", ""))
        post_url = f"https://www.reddit.com{permalink}" if permalink else f"https://www.reddit.com/r/{subreddit_name}"

        return PublishReceipt(
            platform=self.platform,
            driver="praw",
            status="published",
            remote_id=submission_id or None,
            url=post_url,
            message=f"Published video submission to r/{subreddit_name} via PRAW (id={submission_id}).",
            details={"subreddit": subreddit_name, "submission_id": submission_id},
        )
