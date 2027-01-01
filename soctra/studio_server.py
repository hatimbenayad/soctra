from __future__ import annotations

import json
import mimetypes
import re
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlparse

from soctra.models import SoctraError

from .voice_studio.jobs import VoiceStudioManager
from .voice_studio.models import BACKGROUND_GRADIENT_PRESETS, CAPTION_PRESETS, SOCTRA_MODES_CATALOG
from .voice_studio.transcribe_align import get_runtime_capabilities

_SAFE_ID_RE = re.compile(r"^[a-f0-9]{8,32}$")
MAX_UPLOAD_BYTES = 200 * 1024 * 1024  # 200 MB


def _json_bytes(data: Any) -> bytes:
    return json.dumps(data, ensure_ascii=False).encode("utf-8")


def _sanitize_id(value: str) -> str:
    v = (value or "").strip().lower()
    if not _SAFE_ID_RE.match(v):
        raise SoctraError("Invalid id.")
    return v


def _parse_multipart(content_type: str, body: bytes) -> tuple[dict[str, str], dict[str, tuple[str, bytes]]]:
    """Minimal multipart/form-data parser (stdlib only). Returns (fields, files)."""
    m = re.search(r"boundary=(?P<b>[^;]+)", content_type or "", flags=re.IGNORECASE)
    if not m:
        raise SoctraError("Invalid multipart upload (missing boundary).")
    boundary = m.group("b").strip().strip('"')
    if not boundary:
        raise SoctraError("Invalid multipart upload boundary.")
    boundary_bytes = ("--" + boundary).encode("utf-8")
    end_bytes = ("--" + boundary + "--").encode("utf-8")

    fields: dict[str, str] = {}
    files: dict[str, tuple[str, bytes]] = {}

    # Split by boundary; tolerate CRLF
    parts = body.split(boundary_bytes)
    for part in parts:
        if not part or part in (b"--", b"--\r\n"):
            continue
        if part.startswith(b"--"):
            # end marker
            continue
        # Trim leading CRLF
        if part.startswith(b"\r\n"):
            part = part[2:]
        if part.endswith(b"\r\n"):
            part = part[:-2]
        if part == b"--" or part == b"":
            continue
        if b"\r\n\r\n" not in part:
            continue
        header_blob, data = part.split(b"\r\n\r\n", 1)
        # data may end with CRLF before next boundary; already trimmed above mostly
        if data.endswith(b"\r\n"):
            data = data[:-2]
        headers: dict[str, str] = {}
        for line in header_blob.decode("utf-8", errors="ignore").split("\r\n"):
            if ":" not in line:
                continue
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()
        disp = headers.get("content-disposition", "")
        name_m = re.search(r'name="([^"]+)"', disp)
        if not name_m:
            continue
        name = name_m.group(1)
        filename_m = re.search(r'filename="([^"]*)"', disp)
        if filename_m and filename_m.group(1) != "":
            filename = filename_m.group(1)
            files[name] = (filename, data)
        else:
            fields[name] = data.decode("utf-8", errors="replace")
    # Some clients include final end marker attached; safe to ignore.
    _ = end_bytes
    return fields, files


class StudioRequestHandler(BaseHTTPRequestHandler):
    server_version = "SoctraStudio/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:  # quieter
        return

    @property
    def manager(self) -> VoiceStudioManager:
        return self.server.manager  # type: ignore[attr-defined]

    @property
    def ui_dir(self) -> Path:
        return self.server.ui_dir  # type: ignore[attr-defined]

    # ---- helpers ----
    def _send_json(self, status: int, payload: Any) -> None:
        body = _json_bytes(payload)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_bytes(self, status: int, body: bytes, content_type: str, *, headers: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _send_error_json(self, status: int, message: str) -> None:
        self._send_json(status, {"error": message})

    def _read_body(self) -> bytes:
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_UPLOAD_BYTES:
            raise SoctraError(f"Upload is too large (max {MAX_UPLOAD_BYTES // (1024 * 1024)} MB).")
        if length <= 0:
            return b""
        return self.rfile.read(length)

    def _read_json_body(self) -> dict[str, Any]:
        raw = self._read_body()
        if not raw:
            return {}
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            raise SoctraError("Invalid JSON request body.") from exc
        if not isinstance(data, dict):
            raise SoctraError("JSON request body must be an object.")
        return data

    def _parse_upload(self) -> tuple[str, bytes]:
        content_type = self.headers.get("Content-Type", "")
        body = self._read_body()
        if not body:
            raise SoctraError("No file data was uploaded.")

        if content_type.lower().startswith("multipart/form-data"):
            _fields, files = _parse_multipart(content_type, body)
            # accept common field names
            for key in ("file", "audio", "background", "media"):
                if key in files:
                    filename, data = files[key]
                    if not data:
                        raise SoctraError("The uploaded file is empty.")
                    return (filename or "upload"), data
            # fallback to first file
            if files:
                filename, data = next(iter(files.values()))
                if not data:
                    raise SoctraError("The uploaded file is empty.")
                return (filename or "upload"), data
            raise SoctraError("No file found in multipart upload.")

        # Raw binary upload
        filename = unquote(self.headers.get("X-Filename") or "upload")
        return filename, body

    def _serve_file(self, path: Path, *, download_name: str | None = None) -> None:
        if not path.exists() or not path.is_file():
            self._send_error_json(HTTPStatus.NOT_FOUND, "File not found.")
            return

        size = path.stat().st_size
        ctype = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
        range_header = self.headers.get("Range")
        start = 0
        end = size - 1
        status = HTTPStatus.OK
        extra: dict[str, str] = {"Accept-Ranges": "bytes"}

        if range_header and range_header.startswith("bytes="):
            # single range only
            spec = range_header.replace("bytes=", "", 1).strip()
            if "," not in spec:
                a, b = (spec.split("-", 1) + [""])[:2]
                try:
                    if a == "" and b:
                        # suffix bytes
                        length = int(b)
                        if length > 0:
                            start = max(0, size - length)
                            end = size - 1
                    else:
                        start = int(a) if a else 0
                        end = int(b) if b else size - 1
                    start = max(0, start)
                    end = min(size - 1, end)
                    if start > end:
                        self._send_bytes(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE, b"", "text/plain", headers={"Content-Range": f"bytes */{size}"})
                        return
                    status = HTTPStatus.PARTIAL_CONTENT
                    extra["Content-Range"] = f"bytes {start}-{end}/{size}"
                except ValueError:
                    status = HTTPStatus.OK
                    start, end = 0, size - 1

        length = end - start + 1
        if download_name:
            extra["Content-Disposition"] = f'attachment; filename="{download_name}"'
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(length))
        for k, v in extra.items():
            self.send_header(k, v)
        self.end_headers()
        with path.open("rb") as f:
            f.seek(start)
            remaining = length
            while remaining > 0:
                chunk = f.read(min(64 * 1024, remaining))
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)

    # ---- routing ----
    def do_GET(self) -> None:  # noqa: N802
        try:
            parsed = urlparse(self.path)
            path = parsed.path
            if path == "/":
                return self._serve_static("index.html")
            if path.startswith("/assets/"):
                name = path[len("/assets/") :]
                return self._serve_static(name)

            if path == "/api/capabilities":
                caps = get_runtime_capabilities()
                return self._send_json(HTTPStatus.OK, {
                    "capabilities": caps,
                    "caption_presets": list(CAPTION_PRESETS.keys()),
                    "caption_preset_defaults": CAPTION_PRESETS,
                    "background_gradient_presets": BACKGROUND_GRADIENT_PRESETS,
                    "modes_catalog": SOCTRA_MODES_CATALOG,
                    "max_upload_mb": MAX_UPLOAD_BYTES // (1024 * 1024),
                })

            if path == "/api/projects":
                return self._send_json(HTTPStatus.OK, {"projects": self.manager.list_projects()})

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})$", path)
            if m:
                project = self.manager.get_project(m.group(1))
                return self._send_json(HTTPStatus.OK, {"project": project.to_dict()})

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/audio$", path)
            if m:
                project = self.manager.get_project(m.group(1))
                return self._serve_file(Path(project.audio.path))

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/background$", path)
            if m:
                project = self.manager.get_project(m.group(1))
                bg = project.background.media_path
                if not bg:
                    return self._send_error_json(HTTPStatus.NOT_FOUND, "No background media for this project.")
                return self._serve_file(Path(bg))

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/export\.mp4$", path)
            if m:
                project = self.manager.get_project(m.group(1))
                if not project.output_video_path:
                    return self._send_error_json(HTTPStatus.NOT_FOUND, "No export available yet.")
                return self._serve_file(Path(project.output_video_path), download_name=f"voice_studio_{project.project_id}.mp4")

            m = re.match(r"^/api/jobs/([a-f0-9]{8,32})$", path)
            if m:
                job = self.manager.get_job(m.group(1))
                return self._send_json(HTTPStatus.OK, {"job": job.to_dict()})

            self._send_error_json(HTTPStatus.NOT_FOUND, "Not found.")
        except SoctraError as exc:
            self._send_error_json(HTTPStatus.BAD_REQUEST, str(exc))
        except Exception as exc:
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, f"Server error: {exc}")

    def do_POST(self) -> None:  # noqa: N802
        try:
            parsed = urlparse(self.path)
            path = parsed.path

            if path == "/api/projects/upload":
                filename, data = self._parse_upload()
                project = self.manager.create_project_from_upload(filename, data)
                return self._send_json(HTTPStatus.OK, {"project": project.to_dict()})

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/background$", path)
            if m:
                filename, data = self._parse_upload()
                project = self.manager.set_background_media(m.group(1), filename, data)
                return self._send_json(HTTPStatus.OK, {"project": project.to_dict()})

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/transcribe$", path)
            if m:
                body = self._read_json_body()
                job = self.manager.start_transcribe_job(
                    m.group(1),
                    language=body.get("language"),
                    model_size=body.get("model_size"),
                    vad_filter=body.get("vad_filter"),
                    use_whisperx=bool(body.get("use_whisperx", True)),
                )
                return self._send_json(HTTPStatus.OK, {"job": job.to_dict()})

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/realign$", path)
            if m:
                body = self._read_json_body()
                project = self.manager.realign_project(m.group(1), use_whisperx=bool(body.get("use_whisperx", True)))
                return self._send_json(HTTPStatus.OK, {"project": project.to_dict()})

            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/export$", path)
            if m:
                body = self._read_json_body()
                job = self.manager.start_export_job(
                    m.group(1),
                    engine=str(body.get("engine") or "ffmpeg"),
                    fps=int(body.get("fps") or 30),
                )
                return self._send_json(HTTPStatus.OK, {"job": job.to_dict()})

            self._send_error_json(HTTPStatus.NOT_FOUND, "Not found.")
        except SoctraError as exc:
            self._send_error_json(HTTPStatus.BAD_REQUEST, str(exc))
        except Exception as exc:
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, f"Server error: {exc}")

    def do_PUT(self) -> None:  # noqa: N802
        try:
            parsed = urlparse(self.path)
            path = parsed.path
            m = re.match(r"^/api/projects/([a-f0-9]{8,32})/captions$", path)
            if m:
                body = self._read_json_body()
                project = self.manager.save_project_edits(
                    m.group(1),
                    segments=body.get("segments"),
                    style=body.get("style"),
                    background=body.get("background"),
                    language=body.get("language"),
                    model_size=body.get("model_size"),
                    vad_filter=body.get("vad_filter"),
                )
                # Optional regroup when max_words_per_caption changed and words exist but segments empty/need regen signal
                if body.get("regroup") and project.words:
                    max_words = int((body.get("style") or project.style.to_dict()).get("max_words_per_caption", project.style.max_words_per_caption))
                    from .voice_studio.captions import regroup_project_segments

                    project.segments = regroup_project_segments(project.words, max_words=max_words)
                    self.manager._save_project(project)  # type: ignore[attr-defined]
                return self._send_json(HTTPStatus.OK, {"project": project.to_dict()})

            self._send_error_json(HTTPStatus.NOT_FOUND, "Not found.")
        except SoctraError as exc:
            self._send_error_json(HTTPStatus.BAD_REQUEST, str(exc))
        except Exception as exc:
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, f"Server error: {exc}")

    def _serve_static(self, name: str) -> None:
        # prevent traversal
        safe = Path(name).name
        if name != safe and name not in {"index.html", "styles.css", "app.js"}:
            return self._send_error_json(HTTPStatus.NOT_FOUND, "Not found.")
        # allow only known files
        allowed = {"index.html", "styles.css", "app.js"}
        if safe not in allowed:
            return self._send_error_json(HTTPStatus.NOT_FOUND, "Not found.")
        path = self.ui_dir / safe
        if not path.exists():
            return self._send_error_json(HTTPStatus.NOT_FOUND, "UI file not found.")
        ctype = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
        data = path.read_bytes()
        self._send_bytes(HTTPStatus.OK, data, ctype, headers={"Cache-Control": "no-store"})


def run_studio_server(
    *,
    host: str = "127.0.0.1",
    port: int = 8765,
    open_browser: bool = True,
    config_path: Path | None = None,
) -> ThreadingHTTPServer:
    """Run local Soctra Studio server (blocking)."""
    from soctra.config import load_config

    cfg = load_config(config_path=config_path)
    manager = VoiceStudioManager(cache_dir=cfg.cache_dir, output_dir=cfg.output_dir, temp_dir=cfg.temp_dir)
    ui_dir = Path(__file__).resolve().parent / "studio_ui"

    server = ThreadingHTTPServer((host, int(port)), StudioRequestHandler)
    # attach state
    server.manager = manager  # type: ignore[attr-defined]
    server.ui_dir = ui_dir  # type: ignore[attr-defined]

    url = f"http://{host}:{int(port)}/"
    print(f"Soctra Studio running at {url}")

    if open_browser:
        try:
            import webbrowser

            threading.Timer(0.25, lambda: webbrowser.open(url)).start()
        except Exception:
            pass

    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        try:
            server.server_close()
        except Exception:
            pass
    return server
