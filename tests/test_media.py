from pathlib import Path
from types import SimpleNamespace
import pytest

from soctra.media import (
    cleanup_temp_files,
    download_and_prepare_audio,
    fetch_youtube_captions,
    parse_vtt,
)
from soctra.models import (
    CookiesRequiredError,
    NetworkError,
    NoSpeechError,
    PrivateVideoError,
    ToolMissingError,
    VideoNotFoundError,
    VideoRef,
)


def test_parse_vtt_cleans_tags_and_duplicates() -> None:
    vtt = """WEBVTT
Kind: captions
Language: en

00:00:00.000 --> 00:00:02.000
<c>Hello</c> <00:00:00.500><c>world</c>

00:00:02.000 --> 00:00:04.000
Hello world

00:00:04.000 --> 00:00:06.500
Second line here
"""
    segments = parse_vtt(vtt)
    assert len(segments) == 2
    assert segments[0].text == "Hello world"
    assert segments[0].start == 0.0
    assert segments[1].text == "Second line here"
    assert segments[1].end == 6.5


def test_missing_ytdlp_raises_tool_missing(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: None)
    ref = VideoRef(platform="tiktok", video_id="123", url="https://www.tiktok.com/@a/video/123")
    with pytest.raises(ToolMissingError, match="yt-dlp"):
        download_and_prepare_audio(ref, tmp_path)


def test_fetch_youtube_captions_returns_none_when_no_vtt(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr(
        "subprocess.run",
        lambda *args, **kwargs: SimpleNamespace(returncode=0, stdout="", stderr=""),
    )
    ref = VideoRef(platform="youtube", video_id="abc", url="https://youtu.be/abc")
    assert fetch_youtube_captions(ref, tmp_path) is None


def test_fetch_youtube_captions_parses_vtt_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")

    def fake_run(cmd, *args, **kwargs):
        vtt_file = tmp_path / "youtube_abc.en.vtt"
        vtt_file.write_text("WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nWelcome\n", encoding="utf-8")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)
    ref = VideoRef(platform="youtube", video_id="abc", url="https://youtu.be/abc")
    res = fetch_youtube_captions(ref, tmp_path, language="en")
    assert res is not None
    segments, lang = res
    assert lang == "en"
    assert len(segments) == 1
    assert segments[0].text == "Welcome"


@pytest.mark.parametrize(
    ("stderr", "expected_exc"),
    [
        ("ERROR: Private video. Sign in if you've been granted access", PrivateVideoError),
        ("ERROR: Video unavailable. This video has been removed", VideoNotFoundError),
        ("ERROR: [youtube] BaW_jenozKc: This video is unavailable", VideoNotFoundError),
        ("ERROR: Sign in to confirm you're not a bot. Use --cookies", CookiesRequiredError),
        ("ERROR: Unable to download webpage: [Errno 11001] getaddrinfo failed", NetworkError),
        ("ERROR: Requested format is not available. No audio", NoSpeechError),
    ],
)
def test_ytdlp_error_mapping(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, stderr: str, expected_exc: type[Exception]
) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    monkeypatch.setattr(
        "subprocess.run",
        lambda *args, **kwargs: SimpleNamespace(returncode=1, stdout="", stderr=stderr),
    )
    ref = VideoRef(platform="instagram", video_id="xyz", url="https://www.instagram.com/reel/xyz/")
    with pytest.raises(expected_exc):
        download_and_prepare_audio(ref, tmp_path)


def test_download_and_prepare_audio_invokes_ytdlp_and_ffmpeg(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: f"/usr/bin/{name}")
    calls: list[list[str]] = []

    def fake_run(cmd, *args, **kwargs):
        calls.append(cmd)
        if cmd[0] == "yt-dlp":
            (tmp_path / "instagram_xyz.m4a").write_bytes(b"fake-audio")
        elif cmd[0] == "ffmpeg":
            Path(cmd[-1]).write_bytes(b"RIFFfakewav")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr("subprocess.run", fake_run)
    ref = VideoRef(platform="instagram", video_id="xyz", url="https://www.instagram.com/reel/xyz/")
    wav_path, temps = download_and_prepare_audio(ref, tmp_path)
    assert wav_path.suffix == ".wav"
    assert wav_path.is_file()
    assert len(calls) == 2
    assert calls[0][0] == "yt-dlp"
    assert calls[1][0] == "ffmpeg"
    assert "-ar" in calls[1] and "16000" in calls[1]
    assert len(temps) == 2


def test_cleanup_temp_files(tmp_path: Path) -> None:
    f1 = tmp_path / "a.m4a"
    f2 = tmp_path / "a.wav"
    f1.write_bytes(b"1")
    f2.write_bytes(b"2")

    cleanup_temp_files([f1, f2], keep_audio=True)
    assert f1.is_file() and f2.is_file()

    cleanup_temp_files([f1, f2], keep_audio=False)
    assert not f1.exists() and not f2.exists()
