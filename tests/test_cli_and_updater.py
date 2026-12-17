from pathlib import Path
from types import SimpleNamespace
import pytest

from soctra.cli import main
from soctra.models import JobStatus, Segment, TranscriptResult, VideoRef
from soctra.updater import check_ytdlp_outdated, update_ytdlp


def test_check_ytdlp_outdated_warns_when_older(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: "yt-dlp")
    monkeypatch.setattr(
        "subprocess.run",
        lambda *args, **kwargs: SimpleNamespace(returncode=0, stdout="2025.01.01\n", stderr=""),
    )
    monkeypatch.setattr("soctra.updater._fetch_latest_ytdlp_version", lambda timeout=3.0: "2026.02.01")

    warning = check_ytdlp_outdated()
    assert warning is not None
    assert "2025.01.01" in warning
    assert "2026.02.01" in warning
    assert "update-ytdlp" in warning


def test_check_ytdlp_outdated_returns_none_when_current_or_offline(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: "yt-dlp")
    monkeypatch.setattr(
        "subprocess.run",
        lambda *args, **kwargs: SimpleNamespace(returncode=0, stdout="2026.02.01\n", stderr=""),
    )
    monkeypatch.setattr("soctra.updater._fetch_latest_ytdlp_version", lambda timeout=3.0: "2026.02.01")
    assert check_ytdlp_outdated() is None

    monkeypatch.setattr("soctra.updater._fetch_latest_ytdlp_version", lambda timeout=3.0: None)
    assert check_ytdlp_outdated() is None


def test_update_ytdlp_success_and_pip_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: "yt-dlp")
    monkeypatch.setattr(
        "subprocess.run",
        lambda cmd, *args, **kwargs: SimpleNamespace(returncode=0, stdout="Updated to 2026.02.01", stderr=""),
    )
    ok, msg = update_ytdlp()
    assert ok is True
    assert "2026.02.01" in msg

    # Test pip fallback when yt-dlp -U says installed via pip
    calls: list[list[str]] = []

    def fake_run(cmd, *args, **kwargs):
        calls.append(cmd)
        if cmd[:2] == ["yt-dlp", "-U"]:
            return SimpleNamespace(returncode=1, stdout="", stderr="You installed yt-dlp with pip")
        return SimpleNamespace(returncode=0, stdout="Successfully installed yt-dlp-2026.02.01", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)
    ok2, _ = update_ytdlp()
    assert ok2 is True
    assert any("pip" in c for c in calls)


def test_cli_update_ytdlp_subcommand(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    monkeypatch.setattr("soctra.cli.update_ytdlp", lambda: (True, "yt-dlp updated."))
    code = main(["update-ytdlp"])
    assert code == 0
    assert "yt-dlp updated." in capsys.readouterr().out


def test_cli_transcribe_urls_success_and_failure(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("soctra.cli.check_ytdlp_outdated", lambda: None)

    ref = VideoRef(platform="youtube", video_id="abc", url="https://youtu.be/abc")
    res = TranscriptResult(
        video=ref,
        language="en",
        source="captions",
        segments=[Segment(start=0.0, end=1.0, text="Hi")],
        text="Hi",
        output_files={"txt": tmp_path / "youtube_abc.txt"},
    )

    def fake_batch(urls, config=None, on_progress=None):
        return [
            JobStatus(job_id="1", url=urls[0], state="done", progress=1.0, message="Completed", result=res),
        ]

    monkeypatch.setattr("soctra.cli.transcribe_batch", fake_batch)
    code = main(["https://youtu.be/abc", "--output", str(tmp_path)])
    assert code == 0
    assert "youtube_abc.txt" in capsys.readouterr().out

    def fake_batch_fail(urls, config=None, on_progress=None):
        return [
            JobStatus(job_id="1", url=urls[0], state="failed", progress=1.0, message="Failed", error="Private video"),
        ]

    monkeypatch.setattr("soctra.cli.transcribe_batch", fake_batch_fail)
    code2 = main(["https://instagram.com/reel/priv/"])
    assert code2 == 1
    assert "Private video" in capsys.readouterr().err
