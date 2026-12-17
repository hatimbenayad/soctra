from pathlib import Path

from soctra.cache import TranscriptCache
from soctra.models import Segment, TranscriptResult, VideoRef


def _sample_result(platform: str = "youtube", video_id: str = "abc123") -> TranscriptResult:
    ref = VideoRef(platform=platform, video_id=video_id, url=f"https://example.com/{video_id}")
    return TranscriptResult(
        video=ref,
        language="en",
        source="whisper",
        segments=[Segment(start=0.0, end=1.5, text="Hello cache")],
        text="Hello cache",
        cached=False,
    )


def test_cache_miss_returns_none(tmp_path: Path) -> None:
    cache = TranscriptCache(tmp_path)
    ref = VideoRef(platform="youtube", video_id="missing", url="https://youtu.be/missing")
    assert cache.get(ref) is None


def test_cache_put_and_get_returns_cached_true(tmp_path: Path) -> None:
    cache = TranscriptCache(tmp_path)
    result = _sample_result()
    cache.put(result)

    loaded = cache.get(result.video)
    assert loaded is not None
    assert loaded.cached is True
    assert loaded.text == "Hello cache"
    assert loaded.segments == result.segments


def test_cache_isolates_by_platform(tmp_path: Path) -> None:
    cache = TranscriptCache(tmp_path)
    yt = _sample_result(platform="youtube", video_id="sameid")
    ig = _sample_result(platform="instagram", video_id="sameid")
    ig.text = "Instagram text"

    cache.put(yt)
    cache.put(ig)

    assert cache.get(yt.video).text == "Hello cache"
    assert cache.get(ig.video).text == "Instagram text"


def test_corrupted_cache_returns_none(tmp_path: Path) -> None:
    cache = TranscriptCache(tmp_path)
    ref = VideoRef(platform="tiktok", video_id="bad", url="https://tiktok.com/@a/video/1")
    entry_dir = tmp_path / "tiktok" / "bad"
    entry_dir.mkdir(parents=True)
    (entry_dir / "transcript.json").write_text("{corrupt json", encoding="utf-8")

    assert cache.get(ref) is None


def test_cache_invalidate(tmp_path: Path) -> None:
    cache = TranscriptCache(tmp_path)
    result = _sample_result()
    cache.put(result)
    assert cache.invalidate(result.video) is True
    assert cache.get(result.video) is None
    assert cache.invalidate(result.video) is False
