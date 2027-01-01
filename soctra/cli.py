from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Sequence

from soctra.api import transcribe_batch
from soctra.config import load_config
from soctra.models import JobStatus, SoctraError
from soctra.updater import check_ytdlp_outdated, update_ytdlp


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="soctra",
        description="Soctra: local, 100% free social media video link to timestamped transcript.",
    )
    parser.add_argument(
        "targets",
        nargs="+",
        help="Video URLs, 'update-ytdlp', 'render-plan <plan.json>', 'discover <source> <query>', or 'analyze-ref <path>'.",
    )
    parser.add_argument("--config", type=Path, default=None, help="Path to soctra.toml config file.")
    parser.add_argument("--model", dest="model_size", default=None, help="Whisper model size (default: small).")
    parser.add_argument("--language", default=None, help="Force spoken language code (e.g. en, fr).")
    parser.add_argument("--cookies", dest="cookies_file", type=Path, default=None, help="Optional cookies.txt path.")
    parser.add_argument("--output", dest="output_dir", type=Path, default=None, help="Output directory.")
    parser.add_argument("--fps", type=int, choices=[30, 60], default=None, help="Override video FPS (30 or 60).")
    parser.add_argument("--keep-audio", action="store_true", default=None, help="Keep temporary audio files.")
    parser.add_argument("--no-update-check", action="store_true", help="Skip startup yt-dlp update check.")
    return parser


def _build_publish_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="soctra publish",
        description="Safely publish or stage a rendered 9:16 video to TikTok, Instagram, X, and Reddit.",
    )
    parser.add_argument("video", type=Path, help="Path to rendered .mp4 video.")
    parser.add_argument(
        "--to",
        required=True,
        help="Comma-separated target platforms: tiktok,instagram,x,reddit",
    )
    parser.add_argument("--caption", default="", help="Post caption / description text.")
    parser.add_argument("--hashtags", default="", help="Optional comma-separated hashtags.")
    parser.add_argument("--title", default=None, help="Post title (required for Reddit).")
    parser.add_argument("--subreddit", default=None, help="Target subreddit name (required for Reddit).")
    parser.add_argument("--flair-id", default=None, help="Optional Reddit post flair ID.")
    parser.add_argument("--media-url", default=None, help="Public HTTPS video URL (for Instagram graph_dev).")
    parser.add_argument("--config", type=Path, default=None, help="Path to soctra.toml config file.")
    parser.add_argument("--dry-run", action="store_true", help="Run preflight checks only (zero side effects).")
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument("--draft", action="store_true", help="Upload to drafts/inbox or stage locally (default).")
    mode_group.add_argument("--live", action="store_true", help="Publish live (requires --yes confirmation).")
    parser.add_argument("--yes", action="store_true", help="Explicit human approval required for --live.")
    return parser


def _run_publish_command(publish_argv: Sequence[str]) -> int:
    from soctra.publishers import PublishMetadata, publish_all

    parser = _build_publish_parser()
    args = parser.parse_args(publish_argv)

    targets = [t.strip() for t in args.to.split(",") if t.strip()]
    hashtags = [h.strip() for h in args.hashtags.split(",") if h.strip()]
    metadata = PublishMetadata(
        caption=args.caption,
        hashtags=hashtags,
        title=args.title,
        subreddit=args.subreddit,
        flair_id=args.flair_id,
        media_url=args.media_url,
    )

    try:
        cfg = load_config(config_path=args.config)
        if args.live and args.yes:
            # Explicit human CLI confirmation (--live --yes) overrides default draft_only for this run.
            cfg.publish.draft_only = False
        receipts = publish_all(
            args.video,
            metadata,
            targets,
            config=cfg.publish,
            dry_run=bool(args.dry_run),
            live=bool(args.live),
            approved=bool(args.yes),
        )
    except SoctraError as exc:
        print(f"Publish failed: {exc}", file=sys.stderr)
        return 1

    had_failure = False
    for r in receipts:
        if r.status in {"failed", "blocked"}:
            had_failure = True
        url_part = f" ({r.url})" if r.url else ""
        print(f"[{r.platform}:{r.driver}] {r.status.upper()} - {r.message}{url_part}")
    return 1 if had_failure else 0


def _build_studio_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="soctra studio",
        description="Launch the local Soctra Studio web UI (Voice Studio / Mode 8).",
    )
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1).")
    parser.add_argument("--port", type=int, default=8765, help="Bind port (default: 8765).")
    parser.add_argument("--no-browser", action="store_true", help="Do not open browser automatically.")
    parser.add_argument("--config", type=Path, default=None, help="Path to soctra.toml config file.")
    return parser


def _build_voice_studio_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="soctra voice-studio",
        description="Turn your own voice recording into a captioned 1080x1920 MP4 (Mode 8).",
    )
    parser.add_argument("audio_path", type=Path, help="Path to your voice recording (MP3, WAV, M4A, AAC, FLAC).")
    parser.add_argument("--language", default="auto", help="Language code or 'auto' (auto, en, es, ar).")
    parser.add_argument("--model", dest="model_size", default="small", help="Whisper model size (default: small).")
    parser.add_argument("--preset", default="bold_tiktok", help="Caption preset (default: bold_tiktok).")
    parser.add_argument("--bg-type", dest="bg_type", default="gradient", help="Background type: solid, gradient, soctra_theme.")
    parser.add_argument("--engine", default="ffmpeg", choices=["ffmpeg", "remotion", "auto"], help="Render engine.")
    parser.add_argument("--output", dest="output", type=Path, default=None, help="Output MP4 path.")
    parser.add_argument("--no-vad", action="store_true", help="Disable Silero VAD filtering.")
    parser.add_argument("--use-whisperx", action=argparse.BooleanOptionalAction, default=True, help="Try WhisperX forced alignment when available.")
    parser.add_argument("--fps", type=int, default=30, help="Frame rate (default: 30).")
    parser.add_argument("--config", type=Path, default=None, help="Path to soctra.toml config file.")
    return parser


def _run_studio_command(argv: Sequence[str]) -> int:
    parser = _build_studio_parser()
    args = parser.parse_args(list(argv))
    from soctra.studio_server import run_studio_server

    try:
        run_studio_server(
            host=args.host,
            port=args.port,
            open_browser=not args.no_browser,
            config_path=args.config,
        )
    except Exception as exc:
        print(f"Soctra Studio failed: {exc}", file=sys.stderr)
        return 1
    return 0


def _run_voice_studio_command(argv: Sequence[str]) -> int:
    parser = _build_voice_studio_parser()
    args = parser.parse_args(list(argv))

    from soctra.voice_studio.captions import regroup_project_segments
    from soctra.voice_studio.jobs import VoiceStudioManager
    from soctra.voice_studio.models import CAPTION_PRESETS, BackgroundSpec, CaptionStyle
    from soctra.voice_studio.render import render_voice_studio_video
    from soctra.voice_studio.transcribe_align import transcribe_and_align

    try:
        cfg = load_config(config_path=args.config)
        manager = VoiceStudioManager(
            cache_dir=cfg.cache_dir,
            output_dir=cfg.output_dir,
            temp_dir=cfg.temp_dir,
        )
        if not args.audio_path.is_file():
            raise SoctraError(f"Audio file not found: {args.audio_path}")
        audio_data = args.audio_path.read_bytes()
        project = manager.create_project_from_upload(args.audio_path.name, audio_data)

        preset_key = args.preset if args.preset in CAPTION_PRESETS else "bold_tiktok"
        project.style = CaptionStyle.from_preset(preset_key)
        project.model_size = args.model_size
        project.language = args.language
        project.vad_filter = not args.no_vad

        if args.bg_type in {"solid", "gradient", "soctra_theme"}:
            project.background = BackgroundSpec(kind=args.bg_type)
        manager._save_project(project)  # type: ignore[attr-defined]

        def on_stage(stage: str, message: str) -> None:
            print(f"[{stage}] {message}")

        result = transcribe_and_align(
            Path(project.audio.path),
            temp_dir=manager.temp_dir,
            language=args.language,
            model_size=args.model_size,
            vad_filter=not args.no_vad,
            use_whisperx=bool(args.use_whisperx),
            max_words_per_caption=project.style.max_words_per_caption,
            on_stage=on_stage,
        )
        project.segments = result["segments"]
        project.words = result["words"]
        project.detected_language = result.get("detected_language")
        project.rtl = bool(result.get("rtl"))
        project.alignment_engine = result.get("alignment_engine")
        project.alignment_warning = result.get("alignment_warning")
        if project.alignment_warning:
            print(f"Note: {project.alignment_warning}")

        # Ensure regroup respects preset max_words_per_caption
        project.segments = regroup_project_segments(project.words, max_words=project.style.max_words_per_caption)
        manager._save_project(project)  # type: ignore[attr-defined]

        output = args.output or (cfg.output_dir / "voice_studio" / f"{project.project_id}.mp4")
        out_path = render_voice_studio_video(
            project,
            output,
            engine=args.engine,
            fps=args.fps,
            on_stage=on_stage,
        )
        print(f"Done: {out_path}")
        return 0
    except SoctraError as exc:
        print(f"Voice Studio failed: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"Voice Studio error: {exc}", file=sys.stderr)
        return 1


def _build_voice_analyze_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="soctra voice-analyze",
        description="Transcribe and align a voice recording to JSON word/segment timestamps for AI storyboarding.",
    )
    parser.add_argument("audio_path", type=Path, help="Path to your voice recording (MP3, WAV, M4A, AAC, FLAC).")
    parser.add_argument("--language", default="auto", help="Language code or 'auto' (auto, en, es, ar, ar-MA, ...).")
    parser.add_argument("--model", dest="model_size", default=None, help="Whisper model size (defaults to config).")
    parser.add_argument("--no-vad", action="store_true", help="Disable Silero VAD filtering.")
    parser.add_argument(
        "--no-use-whisperx",
        action="store_true",
        help="Skip WhisperX alignment and use faster-whisper native word timestamps directly.",
    )
    parser.add_argument(
        "--out",
        dest="out",
        type=Path,
        default=None,
        help="Optional timing JSON destination path (default: <output_dir>/voice_studio/<stem>.timing.json).",
    )
    parser.add_argument("--config", type=Path, default=None, help="Path to soctra.toml config file.")
    return parser


def _run_voice_analyze_command(argv: Sequence[str]) -> int:
    import json as _json

    from soctra.voice_studio.bridge import voice_result_from_recording

    parser = _build_voice_analyze_parser()
    args = parser.parse_args(list(argv))
    try:
        cfg = load_config(config_path=args.config)
        out_path = args.out
        output_dir = out_path.parent if out_path is not None else (cfg.output_dir / "voice_studio")
        stem = out_path.stem if out_path is not None else args.audio_path.stem
        vr = voice_result_from_recording(
            args.audio_path,
            language=args.language,
            model_size=args.model_size,
            vad_filter=(not args.no_vad),
            use_whisperx=(not args.no_use_whisperx),
            output_dir=output_dir,
            stem=stem,
            config=cfg,
        )
        timing_path = Path(vr.timing_json_path)
        if out_path is not None and timing_path.resolve() != out_path.resolve():
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_text(timing_path.read_text(encoding="utf-8"), encoding="utf-8")
            timing_path = out_path
        data = _json.loads(timing_path.read_text(encoding="utf-8"))
        payload = {
            "audio_path": str(vr.audio_path),
            "timing_json_path": str(timing_path),
            "total_duration": float(vr.total_duration),
            "language": data.get("language") or vr.language,
            "rtl": bool(data.get("rtl", False)),
            "alignment_engine": data.get("alignment_engine"),
            "alignment_warning": data.get("alignment_warning"),
            "segments": data.get("segments", []),
            "words": data.get("words", []),
        }
        rendered = _json.dumps(payload, ensure_ascii=False, indent=2)
        try:
            print(rendered)
        except UnicodeEncodeError:
            print(_json.dumps(payload, ensure_ascii=True, indent=2))
        return 0
    except SoctraError as exc:
        print(f"Voice analyze failed: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"Voice analyze error: {exc}", file=sys.stderr)
        return 1


def main(argv: Sequence[str] | None = None) -> int:
    raw_argv = list(sys.argv[1:] if argv is None else argv)
    if raw_argv and raw_argv[0] == "publish":
        return _run_publish_command(raw_argv[1:])
    if raw_argv and raw_argv[0] == "studio":
        return _run_studio_command(raw_argv[1:])
    if raw_argv and raw_argv[0] == "voice-studio":
        return _run_voice_studio_command(raw_argv[1:])
    if raw_argv and raw_argv[0] == "voice-analyze":
        return _run_voice_analyze_command(raw_argv[1:])

    parser = _build_parser()
    args = parser.parse_args(raw_argv)

    if len(args.targets) == 1 and args.targets[0] == "update-ytdlp":
        ok, message = update_ytdlp()
        stream = sys.stdout if ok else sys.stderr
        print(message, file=stream)
        return 0 if ok else 1

    if len(args.targets) == 2 and args.targets[0] == "render-plan":
        from soctra.apple_plan import render_apple_plan

        try:
            cfg = load_config(config_path=args.config)
            res = render_apple_plan(Path(args.targets[1]), output_dir=args.output_dir, fps=args.fps, config=cfg)
            print(f"Rendered video: {res.video_path}")
            return 0
        except SoctraError as exc:
            print(f"Render failed: {exc}", file=sys.stderr)
            return 1

    if len(args.targets) >= 3 and args.targets[0] == "discover":
        from soctra.discovery import discover_topics, discovery_items_to_facts

        source = args.targets[1]
        query = " ".join(args.targets[2:])
        try:
            items = discover_topics(source, query)
            facts = discovery_items_to_facts(items)
            for fact in facts:
                print(f"[{fact.fact_id}] {fact.claim} ({fact.source})")
            return 0
        except SoctraError as exc:
            print(f"Discovery failed: {exc}", file=sys.stderr)
            return 1

    if len(args.targets) == 2 and args.targets[0] == "analyze-ref":
        from soctra.ref_analysis import analyze_reference_video

        try:
            report = analyze_reference_video(Path(args.targets[1]), output_dir=args.output_dir)
            print(
                f"Reference analysis: {report.shot_count} shots, {report.total_duration}s total, "
                f"avg {report.avg_shot_duration}s/shot, suggested mode: {report.suggested_mode}"
            )
            return 0
        except SoctraError as exc:
            print(f"Reference analysis failed: {exc}", file=sys.stderr)
            return 1

    overrides = {
        "model_size": args.model_size,
        "language": args.language,
        "cookies_file": args.cookies_file,
        "output_dir": args.output_dir,
        "keep_audio": True if args.keep_audio else None,
    }

    try:
        cfg = load_config(config_path=args.config, overrides=overrides)
    except SoctraError as exc:
        print(f"Configuration error: {exc}", file=sys.stderr)
        return 1

    if cfg.check_ytdlp_updates and not args.no_update_check:
        warning = check_ytdlp_outdated()
        if warning:
            print(warning, file=sys.stderr)

    def _on_progress(status: JobStatus) -> None:
        if status.state in {"fetching_captions", "downloading", "transcribing", "exporting", "cached"}:
            print(f"[{status.job_id}] {status.message}...")

    statuses = transcribe_batch(args.targets, config=cfg, on_progress=_on_progress)

    had_failure = False
    for st in statuses:
        if st.state in {"done", "cached"} and st.result is not None:
            tag = "cached" if st.result.cached else st.result.source
            print(f"[{st.job_id}] Done ({tag}, lang={st.result.language}): {st.url}")
            for fmt, path in st.result.output_files.items():
                print(f"  - {fmt}: {path}")
        else:
            had_failure = True
            print(f"[{st.job_id}] Failed ({st.url}): {st.error or 'Unknown error'}", file=sys.stderr)

    return 1 if had_failure else 0


if __name__ == "__main__":
    raise SystemExit(main())
