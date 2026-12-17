import pytest

from soctra.models import UnsupportedURLError
from soctra.url_parser import parse_video_url


@pytest.mark.parametrize(
    ("url", "expected_platform", "expected_id"),
    [
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"),
        ("https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=42s", "youtube", "dQw4w9WgXcQ"),
        ("https://youtu.be/dQw4w9WgXcQ?si=abc123", "youtube", "dQw4w9WgXcQ"),
        ("https://www.youtube.com/shorts/abcDEF12345", "youtube", "abcDEF12345"),
        ("https://www.youtube.com/embed/abcDEF12345", "youtube", "abcDEF12345"),
        ("https://www.instagram.com/reel/C8xyz123ABC/?igsh=MW9x", "instagram", "C8xyz123ABC"),
        ("https://instagram.com/reels/C8xyz123ABC/", "instagram", "C8xyz123ABC"),
        ("https://www.instagram.com/p/C8xyz123ABC/", "instagram", "C8xyz123ABC"),
        ("https://www.instagram.com/tv/C8xyz123ABC/", "instagram", "C8xyz123ABC"),
        ("https://www.tiktok.com/@creator/video/7351234567890123456?is_from_webapp=1", "tiktok", "7351234567890123456"),
        ("https://vm.tiktok.com/ZM6abcDEF/", "tiktok", "ZM6abcDEF"),
        ("https://vt.tiktok.com/ZS6abcDEF/", "tiktok", "ZS6abcDEF"),
        ("https://x.com/user/status/1801234567890123456?s=20", "x", "1801234567890123456"),
        ("https://twitter.com/user/status/1801234567890123456", "x", "1801234567890123456"),
    ],
)
def test_supported_urls(url: str, expected_platform: str, expected_id: str) -> None:
    ref = parse_video_url(url)
    assert ref.platform == expected_platform
    assert ref.video_id == expected_id
    assert ref.url == url.strip()


@pytest.mark.parametrize(
    "bad_url",
    [
        "",
        "   ",
        "not-a-url",
        "ftp://youtube.com/watch?v=dQw4w9WgXcQ",
        "https://vimeo.com/123456",
        "https://www.youtube.com/",
        "https://www.youtube.com/@channel",
        "https://www.instagram.com/username/",
        "https://www.tiktok.com/@username",
        "https://x.com/username",
    ],
)
def test_unsupported_urls_raise(bad_url: str) -> None:
    with pytest.raises(UnsupportedURLError):
        parse_video_url(bad_url)
