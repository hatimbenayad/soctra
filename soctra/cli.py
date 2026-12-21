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


def main(argv: Sequence[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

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
