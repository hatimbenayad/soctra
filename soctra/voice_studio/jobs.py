from __future__ import annotations

import json
import re
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Callable

from soctra.models import SoctraError

from .audio import (
    SUPPORTED_AUDIO_EXTENSIONS,
    SUPPORTED_BG_IMAGE_EXTENSIONS,
    SUPPORTED_BG_VIDEO_EXTENSIONS,
    extract_waveform_peaks,
    prepare_stt_wav,
    probe_audio_metadata,
    validate_audio_file,
)
from .captions import regroup_project_segments
from .models import (
    AudioMetadata,
    BackgroundSpec,
    CaptionStyle,
    VoiceJobStatus,
    VoiceStudioProject,
)
from .render import render_voice_studio_video
from .transcribe_align import realign_edited_segments, transcribe_and_align

_SAFE_ID_RE = re.compile(r"^[a-f0-9]{8,32}$")


def _safe_id(value: str) -> str:
    v = str(value or "").strip().lower()
    if not _SAFE_ID_RE.match(v):
        raise SoctraError("Invalid project or job id.")
    return v


def _safe_filename(name: str, fallback: str = "upload") -> str:
    base = Path(name or fallback).name
    cleaned = "".join(ch if (ch.isalnum() or ch in " ._-()") else "_" for ch in base).strip(" .")
    return cleaned or fallback


class VoiceStudioManager:
    def __init__(self, cache_dir: Path = Path(".soctra_cache"), output_dir: Path = Path("output"), temp_dir: Path = Path(".soctra_tmp")) -> None:
        self.cache_dir = Path(cache_dir)
        self.output_dir = Path(output_dir)
        self.temp_dir = Path(temp_dir)
        self.root_dir = self.cache_dir / "voice_studio"
        self.root_dir.mkdir(parents=True, exist_ok=True)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.temp_dir.mkdir(parents=True, exist_ok=True)

        self._jobs: dict[str, VoiceJobStatus] = {}
        self._lock = threading.Lock()

    # ---- paths ----
    def _project_dir(self, project_id: str) -> Path:
        pid = _safe_id(project_id)
        d = self.root_dir / pid
        d.mkdir(parents=True, exist_ok=True)
        return d

    def _project_json_path(self, project_id: str) -> Path:
        return self._project_dir(project_id) / "project.json"

    # ---- persistence ----
    def _save_project(self, project: VoiceStudioProject) -> None:
        path = self._project_json_path(project.project_id)
        path.write_text(json.dumps(project.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8")

    def get_project(self, project_id: str) -> VoiceStudioProject:
        path = self._project_json_path(project_id)
        if not path.exists():
            raise SoctraError("Voice Studio project not found.")
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise SoctraError("Project data is corrupted.") from exc
        return VoiceStudioProject.from_dict(data)

    def list_projects(self) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for p in sorted(self.root_dir.glob("*/project.json")):
            try:
                data = json.loads(p.read_text(encoding="utf-8"))
                proj = VoiceStudioProject.from_dict(data)
                items.append(
                    {
                        "project_id": proj.project_id,
                        "filename": proj.audio.filename,
                        "duration": proj.audio.duration,
                        "detected_language": proj.detected_language,
                        "rtl": proj.rtl,
                        "has_captions": bool(proj.segments),
                        "output_video_path": proj.output_video_path,
                    }
                )
            except Exception:
                continue
        return items

    # ---- jobs ----
    def _set_job(self, status: VoiceJobStatus) -> None:
        with self._lock:
            status.updated_at = time.time()
            self._jobs[status.job_id] = status

    def _update_job(self, job_id: str, **changes: Any) -> VoiceJobStatus:
        with self._lock:
            job = self._jobs[job_id]
            for k, v in changes.items():
                setattr(job, k, v)
            job.updated_at = time.time()
            self._jobs[job_id] = job
            return VoiceJobStatus(**job.to_dict())

    def get_job(self, job_id: str) -> VoiceJobStatus:
        jid = _safe_id(job_id)
        with self._lock:
            job = self._jobs.get(jid)
            if job is None:
                raise SoctraError("Job not found.")
            return VoiceJobStatus(**job.to_dict())

    # ---- project operations ----
    def create_project_from_upload(self, filename: str, data: bytes) -> VoiceStudioProject:
        if not data:
            raise SoctraError("The uploaded audio file is empty.")
        safe_name = _safe_filename(filename, fallback="audio")
        ext = Path(safe_name).suffix.lower()
        if ext not in SUPPORTED_AUDIO_EXTENSIONS:
            allowed = ", ".join(sorted(SUPPORTED_AUDIO_EXTENSIONS))
            raise SoctraError(f"Unsupported audio format '{ext or '(none)'}'. Supported formats: {allowed}.")

        project_id = uuid.uuid4().hex[:12]
        project_dir = self._project_dir(project_id)
        audio_path = project_dir / f"audio{ext}"
        audio_path.write_bytes(data)

        # Validate and probe
        validate_audio_file(audio_path)
        meta = probe_audio_metadata(audio_path)

        # Prepare temp WAV only for waveform extraction, then delete it immediately.
        tmp_wav = self.temp_dir / f"wave_{project_id}.wav"
        waveform: list[float] = []
        try:
            prepare_stt_wav(audio_path, tmp_wav)
            waveform = extract_waveform_peaks(tmp_wav, num_bars=120)
        finally:
            try:
                if tmp_wav.exists():
                    tmp_wav.unlink()
            except Exception:
                pass

        project = VoiceStudioProject(
            project_id=project_id,
            audio=AudioMetadata(
                filename=safe_name,
                path=str(audio_path),
                size_bytes=int(meta.get("size_bytes") or len(data)),
                duration=float(meta.get("duration") or 0.0),
                sample_rate=meta.get("sample_rate"),
                channels=meta.get("channels"),
                codec=meta.get("codec"),
                format_name=meta.get("format_name"),
                waveform_peaks=waveform,
            ),
            style=CaptionStyle.from_preset("bold_tiktok"),
            background=BackgroundSpec(kind="gradient"),
        )
        self._save_project(project)
        return project

    def set_background_media(self, project_id: str, filename: str, data: bytes) -> VoiceStudioProject:
        project = self.get_project(project_id)
        if not data:
            raise SoctraError("The uploaded background file is empty.")
        safe_name = _safe_filename(filename, fallback="background")
        ext = Path(safe_name).suffix.lower()
        if ext in SUPPORTED_BG_IMAGE_EXTENSIONS:
            kind = "image"
        elif ext in SUPPORTED_BG_VIDEO_EXTENSIONS:
            kind = "video"
        else:
            allowed = ", ".join(sorted(SUPPORTED_BG_IMAGE_EXTENSIONS | SUPPORTED_BG_VIDEO_EXTENSIONS))
            raise SoctraError(f"Unsupported background format '{ext}'. Supported formats: {allowed}.")

        project_dir = self._project_dir(project.project_id)
        # remove old bg files
        for old in project_dir.glob("bg.*"):
            try:
                old.unlink()
            except Exception:
                pass
        bg_path = project_dir / f"bg{ext}"
        bg_path.write_bytes(data)
        project.background.kind = kind
        project.background.media_path = str(bg_path)
        self._save_project(project)
        return project

    def save_project_edits(
        self,
        project_id: str,
        *,
        segments: list[dict[str, Any]] | None = None,
        style: dict[str, Any] | None = None,
        background: dict[str, Any] | None = None,
        language: str | None = None,
        model_size: str | None = None,
        vad_filter: bool | None = None,
    ) -> VoiceStudioProject:
        from .models import CaptionSegment

        project = self.get_project(project_id)
        if segments is not None:
            project.segments = [CaptionSegment.from_dict(s) for s in segments]
            # keep project.words in sync with edited segments order
            project.words = [w for seg in project.segments for w in seg.words]
        if style is not None:
            project.style = CaptionStyle.from_dict(style)
        if background is not None:
            project.background = BackgroundSpec.from_dict(background)
        if language is not None:
            project.language = str(language)
        if model_size is not None:
            project.model_size = str(model_size)
        if vad_filter is not None:
            project.vad_filter = bool(vad_filter)
        self._save_project(project)
        return project

    # ---- transcription job ----
    def start_transcribe_job(
        self,
        project_id: str,
        *,
        language: str | None = None,
        model_size: str | None = None,
        vad_filter: bool | None = None,
        use_whisperx: bool = True,
    ) -> VoiceJobStatus:
        project = self.get_project(project_id)
        if language is not None:
            project.language = str(language)
        if model_size is not None:
            project.model_size = str(model_size)
        if vad_filter is not None:
            project.vad_filter = bool(vad_filter)
        self._save_project(project)

        job_id = uuid.uuid4().hex[:12]
        status = VoiceJobStatus(
            job_id=job_id,
            project_id=project.project_id,
            kind="transcribe",
            stage="loading_audio",
            message="Preparing audio for transcription",
            done=False,
        )
        self._set_job(status)

        thread = threading.Thread(
            target=self._run_transcribe_job,
            args=(job_id, project.project_id, use_whisperx),
            daemon=True,
        )
        thread.start()
        return status

    def _run_transcribe_job(self, job_id: str, project_id: str, use_whisperx: bool) -> None:
        try:
            project = self.get_project(project_id)

            def on_stage(stage: str, message: str) -> None:
                done = stage in {"ready", "done"}
                self._update_job(job_id, stage=stage, message=message, done=done)

            result = transcribe_and_align(
                Path(project.audio.path),
                temp_dir=self.temp_dir,
                language=project.language,
                model_size=project.model_size,
                vad_filter=project.vad_filter,
                use_whisperx=use_whisperx,
                max_words_per_caption=project.style.max_words_per_caption,
                on_stage=on_stage,
            )
            project = self.get_project(project_id)
            project.segments = result["segments"]
            project.words = result["words"]
            project.detected_language = result.get("detected_language")
            project.rtl = bool(result.get("rtl"))
            project.alignment_engine = result.get("alignment_engine")
            project.alignment_warning = result.get("alignment_warning")
            self._save_project(project)
            self._update_job(job_id, stage="ready", message="Ready for editing", done=True, error=None)
        except Exception as exc:
            self._update_job(job_id, stage="error", message="Transcription failed", done=True, error=str(exc))

    # ---- realign ----
    def realign_project(self, project_id: str, *, use_whisperx: bool = True) -> VoiceStudioProject:
        project = self.get_project(project_id)
        if not project.segments:
            raise SoctraError("No captions to re-align yet. Generate captions first.")
        segments, engine, warning = realign_edited_segments(
            Path(project.audio.path),
            project.segments,
            temp_dir=self.temp_dir,
            language=project.detected_language or project.language,
            use_whisperx=use_whisperx,
        )
        project.segments = segments
        project.words = [w for s in segments for w in s.words]
        project.alignment_engine = engine
        if warning:
            project.alignment_warning = warning
        self._save_project(project)
        return project

    # ---- export job ----
    def start_export_job(self, project_id: str, *, engine: str = "ffmpeg", fps: int = 30) -> VoiceJobStatus:
        project = self.get_project(project_id)
        if not project.segments:
            raise SoctraError("Generate captions before exporting the video.")
        if not Path(project.audio.path).exists():
            raise SoctraError("Original audio file is missing for this project.")

        job_id = uuid.uuid4().hex[:12]
        status = VoiceJobStatus(
            job_id=job_id,
            project_id=project.project_id,
            kind="export",
            stage="preparing_render",
            message="Preparing export",
            done=False,
        )
        self._set_job(status)
        thread = threading.Thread(
            target=self._run_export_job,
            args=(job_id, project.project_id, engine, fps),
            daemon=True,
        )
        thread.start()
        return status

    def _run_export_job(self, job_id: str, project_id: str, engine: str, fps: int) -> None:
        try:
            project = self.get_project(project_id)

            def on_stage(stage: str, message: str) -> None:
                done = stage == "done"
                self._update_job(job_id, stage=stage, message=message, done=done)

            output_path = self.output_dir / "voice_studio" / f"{project.project_id}.mp4"
            output_path.parent.mkdir(parents=True, exist_ok=True)
            render_voice_studio_video(project, output_path, engine=engine, fps=fps, on_stage=on_stage)
            project = self.get_project(project_id)
            project.output_video_path = str(output_path)
            self._save_project(project)
            self._update_job(
                job_id,
                stage="done",
                message="Export complete",
                done=True,
                error=None,
                result_path=str(output_path),
            )
        except Exception as exc:
            self._update_job(job_id, stage="error", message="Export failed", done=True, error=str(exc))
