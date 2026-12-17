from __future__ import annotations

import json
import shutil
import subprocess
import sys
from urllib.error import URLError
from urllib.request import urlopen

_PYPI_URL = "https://pypi.org/pypi/yt-dlp/json"


def _fetch_latest_ytdlp_version(timeout: float = 3.0) -> str | None:
    try:
        with urlopen(_PYPI_URL, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return str(data["info"]["version"])
    except (URLError, OSError, KeyError, ValueError, TimeoutError):
        return None


def _get_installed_ytdlp_version() -> str | None:
    if shutil.which("yt-dlp") is None:
        return None
    try:
        proc = subprocess.run(["yt-dlp", "--version"], capture_output=True, text=True, check=False, timeout=5.0)
        if proc.returncode == 0 and proc.stdout.strip():
            return proc.stdout.strip().splitlines()[0]
    except (OSError, subprocess.SubprocessError):
        return None
    return None


def check_ytdlp_outdated(timeout: float = 3.0) -> str | None:
    """Return a friendly warning if yt-dlp is outdated, or None if current/offline."""
    installed = _get_installed_ytdlp_version()
    if not installed:
        return None
    latest = _fetch_latest_ytdlp_version(timeout=timeout)
    if not latest:
        return None
    if installed != latest and installed < latest:
        return (
            f"Note: yt-dlp {installed} is installed, but {latest} is available. "
            "If downloads fail, run: soctra update-ytdlp"
        )
    return None


def update_ytdlp() -> tuple[bool, str]:
    """Update yt-dlp using 'yt-dlp -U' or pip fallback."""
    if shutil.which("yt-dlp") is not None:
        proc = subprocess.run(["yt-dlp", "-U"], capture_output=True, text=True, check=False)
        combined = f"{proc.stdout}\n{proc.stderr}".strip()
        if proc.returncode == 0:
            return True, combined or "yt-dlp is up to date."
        if "pip" not in combined.lower():
            return False, f"Could not update yt-dlp: {combined or 'unknown error'}"

    pip_proc = subprocess.run(
        [sys.executable, "-m", "pip", "install", "-U", "yt-dlp"],
        capture_output=True,
        text=True,
        check=False,
    )
    if pip_proc.returncode == 0:
        return True, (pip_proc.stdout.strip().splitlines()[-1] if pip_proc.stdout.strip() else "yt-dlp updated via pip.")
    err = pip_proc.stderr.strip() or pip_proc.stdout.strip() or "pip upgrade failed."
    return False, f"Could not update yt-dlp: {err}"
