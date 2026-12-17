from __future__ import annotations

import json
from pathlib import Path

from soctra.models import SoctraError, TranscriptResult, VideoRef


class TranscriptCache:
    """File-based cache keyed by (platform, video_id)."""

    def __init__(self, cache_dir: Path) -> None:
        self.cache_dir = Path(cache_dir)

    def _entry_path(self, video: VideoRef) -> Path:
        return self.cache_dir / video.platform / video.video_id / "transcript.json"

    def get(self, video: VideoRef) -> TranscriptResult | None:
        path = self._entry_path(video)
        if not path.is_file():
            return None
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            result = TranscriptResult.from_dict(data)
            result.cached = True
            return result
        except (OSError, ValueError, KeyError, TypeError):
            # Treat corrupted cache entries as a miss so the video can be re-processed cleanly.
            return None

    def put(self, result: TranscriptResult) -> Path:
        path = self._entry_path(result.video)
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = path.with_suffix(".json.tmp")
            tmp_path.write_text(
                json.dumps(result.to_dict(), indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            tmp_path.replace(path)
            return path
        except OSError as exc:
            raise SoctraError(f"Could not write to cache directory '{self.cache_dir}': {exc}") from exc

    def invalidate(self, video: VideoRef) -> bool:
        path = self._entry_path(video)
        if not path.is_file():
            return False
        try:
            path.unlink()
            return True
        except OSError:
            return False
