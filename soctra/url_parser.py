from __future__ import annotations

import re
from urllib.parse import parse_qs, urlparse

from soctra.models import UnsupportedURLError, VideoRef

_YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}
_YOUTUBE_SHORT_HOSTS = {"youtu.be", "www.youtu.be"}
_INSTAGRAM_HOSTS = {"instagram.com", "www.instagram.com", "m.instagram.com"}
_TIKTOK_HOSTS = {"tiktok.com", "www.tiktok.com", "m.tiktok.com"}
_TIKTOK_SHORT_HOSTS = {"vm.tiktok.com", "vt.tiktok.com"}
_X_HOSTS = {"x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"}

_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")


def parse_video_url(url: str) -> VideoRef:
    """Detect platform and extract a stable video_id from a supported social media URL."""
    cleaned = (url or "").strip()
    if not cleaned:
        raise UnsupportedURLError("Please provide a valid http(s) video link.")

    parsed = urlparse(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise UnsupportedURLError("Please provide a valid http(s) video link.")

    host = parsed.netloc.lower().split(":")[0]
    parts = [p for p in parsed.path.split("/") if p]

    if host in _YOUTUBE_HOSTS:
        video_id = _extract_youtube_id(parsed.query, parts)
        return VideoRef(platform="youtube", video_id=video_id, url=cleaned)

    if host in _YOUTUBE_SHORT_HOSTS:
        if parts and _ID_RE.match(parts[0]):
            return VideoRef(platform="youtube", video_id=parts[0], url=cleaned)
        raise UnsupportedURLError("Could not find a video ID in this YouTube link.")

    if host in _INSTAGRAM_HOSTS:
        if len(parts) >= 2 and parts[0] in {"reel", "reels", "p", "tv"} and _ID_RE.match(parts[1]):
            return VideoRef(platform="instagram", video_id=parts[1], url=cleaned)
        raise UnsupportedURLError("Could not find a video ID in this Instagram link.")

    if host in _TIKTOK_HOSTS:
        if len(parts) >= 3 and parts[1] == "video" and parts[2].isdigit():
            return VideoRef(platform="tiktok", video_id=parts[2], url=cleaned)
        raise UnsupportedURLError("Could not find a video ID in this TikTok link.")

    if host in _TIKTOK_SHORT_HOSTS:
        if parts and _ID_RE.match(parts[0]):
            return VideoRef(platform="tiktok", video_id=parts[0], url=cleaned)
        raise UnsupportedURLError("Could not find a video ID in this TikTok link.")

    if host in _X_HOSTS:
        if len(parts) >= 3 and parts[1] == "status" and parts[2].isdigit():
            return VideoRef(platform="x", video_id=parts[2], url=cleaned)
        raise UnsupportedURLError("Could not find a video ID in this X link.")

    raise UnsupportedURLError(
        f"Unsupported link host '{host}'. Soctra supports YouTube, Instagram, TikTok, and X video links."
    )


def _extract_youtube_id(query: str, parts: list[str]) -> str:
    qs = parse_qs(query)
    if "v" in qs and qs["v"] and _ID_RE.match(qs["v"][0]):
        return qs["v"][0]
    if len(parts) >= 2 and parts[0] in {"shorts", "embed", "live"} and _ID_RE.match(parts[1]):
        return parts[1]
    raise UnsupportedURLError("Could not find a video ID in this YouTube link.")
