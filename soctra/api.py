from __future__ import annotations

import queue
import threading
import uuid
from pathlib import Path
from typing import Callable

from soctra.cache import TranscriptCache
from soctra.config import load_config
from soctra.exporters import write_exports
from soctra.media import cleanup_temp_files, download_and_prepare_audio, fetch_youtube_captions
from soctra.models import JobStatus, SoctraConfig, SoctraError, TranscriptResult
from soctra.transcriber import transcribe_audio
from soctra.url_parser import parse_video_url

ProgressCallback = Callable[[JobStatus], None]


def _emit(
    callback: ProgressCallback | None,
    job_id: str,
    url: str,
    state: str,
    progress: float,
    message: str,
    result: TranscriptResult | None = None,
    error: str | None = None,
) -> JobStatus:
    status = JobStatus(
        job_id=job_id,
        url=url,
        state=state,
        progress=progress,
        message=message,
        result=result,
        error=error,
    )
    if callback is not None:
        callback(status)
    return status


def transcribe(
    url: str,
    config: SoctraConfig | None = None,
    on_progress: ProgressCallback | None = None,
    job_id: str | None = None,
) -> TranscriptResult:
    """Turn a supported social media video URL into a timestamped TranscriptResult."""
    cfg = config or load_config()
    jid = job_id or uuid.uuid4().hex[:8]
    cache = TranscriptCache(cfg.cache_dir)

    video = parse_video_url(url)

    cached = cache.get(video)
    if cached is not None:
        write_exports(cached, cfg.output_dir)
        _emit(on_progress, jid, url, "cached", 1.0, "Loaded from cache", result=cached)
        return cached

    temp_files: list[Path] = []
    try:
        segments = None
        detected_lang = cfg.language or "unknown"
        source = "whisper"

        if video.platform == "youtube":
            _emit(on_progress, jid, url, "fetching_captions", 0.2, "Checking YouTube captions")
            cap = fetch_youtube_captions(
                video,
                cfg.temp_dir,
                language=cfg.language,
                cookies_file=cfg.cookies_file,
            )
            if cap is not None:
                segments, detected_lang = cap
                source = "captions"

        if segments is None:
            _emit(on_progress, jid, url, "downloading", 0.35, f"Downloading {video.platform} audio")
            wav_path, temp_files = download_and_prepare_audio(
                video,
                cfg.temp_dir,
                cookies_file=cfg.cookies_file,
            )
            _emit(on_progress, jid, url, "transcribing", 0.65, "Transcribing audio locally")
            segments, detected_lang = transcribe_audio(
                wav_path,
                model_size=cfg.model_size,
                device=cfg.device,
                compute_type=cfg.compute_type,
                language=cfg.language,
                vad_filter=cfg.vad_filter,
            )

        full_text = "\n".join(seg.text for seg in segments)
        result = TranscriptResult(
            video=video,
            language=detected_lang,
            source=source,
            segments=segments,
            text=full_text,
            cached=False,
        )

        _emit(on_progress, jid, url, "exporting", 0.9, "Writing transcript files")
        write_exports(result, cfg.output_dir)
        cache.put(result)
        _emit(on_progress, jid, url, "done", 1.0, "Completed", result=result)
        return result
    finally:
        cleanup_temp_files(temp_files, keep_audio=cfg.keep_audio)


class TranscriptQueue:
    """Background worker queue for sequential CPU transcription with progress callbacks."""

    def __init__(self, config: SoctraConfig | None = None) -> None:
        self.config = config or load_config()
        self._queue: queue.Queue[tuple[str, str, ProgressCallback | None, threading.Event] | None] = queue.Queue()
        self._statuses: dict[str, JobStatus] = {}
        self._lock = threading.Lock()
        self._worker = threading.Thread(target=self._run, name="soctra-worker", daemon=True)
        self._worker.start()

    def submit(self, url: str, on_progress: ProgressCallback | None = None) -> str:
        job_id = uuid.uuid4().hex[:8]
        done_event = threading.Event()
        initial = _emit(on_progress, job_id, url, "queued", 0.0, "Queued")
        with self._lock:
            self._statuses[job_id] = initial
        self._queue.put((job_id, url, on_progress, done_event))
        return job_id

    def submit_many(self, urls: list[str], on_progress: ProgressCallback | None = None) -> list[str]:
        return [self.submit(url, on_progress=on_progress) for url in urls]

    def get_status(self, job_id: str) -> JobStatus | None:
        with self._lock:
            return self._statuses.get(job_id)

    def wait_all(self) -> list[JobStatus]:
        self._queue.join()
        with self._lock:
            return list(self._statuses.values())

    def shutdown(self) -> None:
        self._queue.put(None)
        self._worker.join(timeout=5.0)

    def _run(self) -> None:
        while True:
            item = self._queue.get()
            if item is None:
                self._queue.task_done()
                break
            job_id, url, callback, done_event = item

            def _track(status: JobStatus) -> None:
                with self._lock:
                    self._statuses[job_id] = status
                if callback is not None:
                    callback(status)

            try:
                transcribe(url, config=self.config, on_progress=_track, job_id=job_id)
            except SoctraError as exc:
                _track(
                    JobStatus(
                        job_id=job_id,
                        url=url,
                        state="failed",
                        progress=1.0,
                        message="Failed",
                        error=str(exc),
                    )
                )
            except Exception as exc:  # pragma: no cover - defensive fallback
                _track(
                    JobStatus(
                        job_id=job_id,
                        url=url,
                        state="failed",
                        progress=1.0,
                        message="Failed",
                        error=f"Unexpected error: {exc}",
                    )
                )
            finally:
                done_event.set()
                self._queue.task_done()


def transcribe_batch(
    urls: list[str],
    config: SoctraConfig | None = None,
    on_progress: ProgressCallback | None = None,
) -> list[JobStatus]:
    """Queue multiple URLs in the background, wait for completion, and return all JobStatuses."""
    tq = TranscriptQueue(config=config)
    try:
        tq.submit_many(urls, on_progress=on_progress)
        return tq.wait_all()
    finally:
        tq.shutdown()
