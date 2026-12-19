from __future__ import annotations

import hashlib
import html
import json
import re
import shutil
import subprocess
import tempfile
import zipfile
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Any

from soctra.models import SoctraError, ToolMissingError

DEFAULT_VIDEO_DIR = Path(__file__).resolve().parent.parent / "video"
CLEAN_SVG_SCRIPT = DEFAULT_VIDEO_DIR / "scripts" / "clean_svg.mjs"

_HEX_COLOR_RE = re.compile(r"#([0-9a-fA-F]{3,8})\b")
_RGB_COLOR_RE = re.compile(r"rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)", re.IGNORECASE)
_SVG_ATTR_COLOR_RE = re.compile(
    r'\b(?:fill|stroke|stop-color)\s*=\s*["\']([^"\']+)["\']',
    re.IGNORECASE,
)

# Curated filename -> enriched tags mapping for Open Doodles & channel topics.
OPEN_DOODLES_ENRICHED_TAGS: dict[str, list[str]] = {
    "reading": ["person", "reading", "learn", "docs", "study", "thinking", "book"],
    "reading-side": ["person", "reading", "learn", "docs", "study", "thinking", "book"],
    "sitting-reading": ["person", "reading", "learn", "docs", "study", "thinking"],
    "unboxing": ["person", "surprised", "surprise", "reveal", "launch", "open", "box", "product"],
    "coffee": ["person", "chill", "morning", "break", "work", "coding", "relax"],
    "meditating": ["person", "thinking", "focus", "calm", "zen", "mind", "ai"],
    "levitate": ["person", "magic", "ai", "future", "fast", "growth", "float"],
    "float": ["person", "chill", "relax", "float", "idea"],
    "running": ["person", "fast", "speed", "sprint", "hustle", "urgent"],
    "sprinting": ["person", "fast", "speed", "rocket", "rush", "deadline"],
    "jumping": ["person", "celebrate", "win", "growth", "success", "happy"],
    "dancing": ["person", "celebrate", "music", "happy", "win", "party"],
    "groovy": ["person", "celebrate", "music", "creative", "vibe"],
    "strolling": ["person", "walk", "casual", "explore", "journey"],
    "chilling": ["person", "chill", "relax", "laptop", "couch", "home"],
    "laying": ["person", "chill", "relax", "sleep", "idle"],
    "sitting": ["person", "wait", "thinking", "sit", "listen"],
    "selfie": ["person", "camera", "social", "tiktok", "creator", "phone"],
    "sleek": ["person", "minimal", "style", "fashion", "confident"],
    "clumsy": ["person", "bug", "error", "mistake", "drop", "fail", "surprised"],
    "swinging": ["person", "play", "freedom", "creative"],
    "roller-skating": ["person", "fast", "speed", "smooth", "motion"],
    "moshing": ["person", "shouting", "energy", "hype", "viral"],
    "zombieing": ["person", "tired", "burnout", "bug", "night", "grind"],
    "loving": ["person", "heart", "like", "audience", "community"],
    "petting": ["person", "dog", "friendly", "companion"],
    "doggie": ["object", "dog", "pet", "companion", "mascot"],
    "dog-jump": ["object", "dog", "jump", "happy", "fast"],
    "plant": ["object", "plant", "growth", "nature", "calm"],
    "ice-cream": ["object", "treat", "reward", "fun"],
    "ballet": ["person", "balance", "dance", "grace"],
    "bikini": ["person", "summer", "beach"],
    "feature-moons": ["object", "moon", "night", "dark", "stars"],
    "hero-coffee": ["person", "coffee", "work", "morning", "creator"],
}

COMPOSITION_ENRICHED_TAGS: dict[str, list[str]] = {
    "composition-1": ["scene", "team", "community", "people", "collab"],
    "composition-2": ["scene", "creative", "music", "celebrate", "viral"],
    "composition-3": ["scene", "fast", "motion", "sprint", "growth"],
    "composition-4": ["scene", "docs", "learn", "reading", "research"],
    "composition-6": ["scene", "relax", "chill", "creator", "workspace"],
    "composition-7": ["scene", "jump", "launch", "celebrate", "rocket"],
    "composition-8": ["scene", "balance", "thinking", "focus", "ai"],
    "composition-9": ["scene", "social", "creator", "selfie", "tiktok"],
    "composition-10": ["scene", "sprint", "speed", "deadline", "launch"],
    "composition-11": ["scene", "team", "shouting", "hype", "viral"],
    "composition-12": ["scene", "coding", "chill", "work", "coffee"],
    "composition-13": ["scene", "unboxing", "reveal", "launch", "surprised"],
    "composition-14": ["scene", "growth", "happy", "celebrate", "win"],
    "composition-15": ["scene", "thinking", "meditating", "focus", "agent"],
    "composition-16": ["scene", "reading", "study", "docs", "open-source"],
    "composition-19": ["scene", "walk", "explore", "search", "journey"],
    "composition-20": ["scene", "bug", "error", "surprised", "problem"],
    "composition-21": ["scene", "chill", "break", "relax", "coffee"],
    "composition-22": ["scene", "fast", "speed", "roller", "smooth"],
    "composition-23": ["scene", "magic", "ai", "future", "levitate"],
    "composition-24": ["scene", "community", "people", "social", "growth"],
}

# Curated Tabler icons (~62 stroke icons, drawable=True, MIT)
CURATED_TABLER_ICONS: list[tuple[str, list[str]]] = [
    ("robot", ["agent", "ai", "bot", "automation", "robot"]),
    ("brain", ["ai", "thinking", "mind", "model", "neural", "learn"]),
    ("cpu", ["ai", "chip", "compute", "local", "hardware", "cpu"]),
    ("sparkles", ["ai", "magic", "free", "feature", "new", "highlight"]),
    ("terminal-2", ["terminal", "cli", "command", "shell", "code"]),
    ("code", ["code", "dev", "script", "repo", "programming"]),
    ("git-branch", ["git", "repo", "open-source", "branch", "github"]),
    ("brand-github", ["github", "repo", "open-source", "code"]),
    ("folder-code", ["repo", "project", "files", "code"]),
    ("file-zip", ["archive", "zip", "pack", "extract", "file"]),
    ("package", ["package", "box", "unboxing", "module", "release"]),
    ("server", ["server", "backend", "host", "cloud", "infra"]),
    ("database", ["database", "storage", "cache", "data", "server"]),
    ("cloud-off", ["local", "offline", "no-cloud", "privacy"]),
    ("cloud", ["cloud", "api", "hosting", "web"]),
    ("network", ["network", "pipeline", "nodes", "flow"]),
    ("lock", ["lock", "security", "paywall", "privacy", "private"]),
    ("lock-open", ["unlock", "free", "open", "open-source", "access"]),
    ("shield-check", ["security", "verify", "safe", "integrity", "shield"]),
    ("shield-lock", ["security", "privacy", "guard", "lock"]),
    ("key", ["key", "auth", "token", "access", "security"]),
    ("eye-off", ["privacy", "stealth", "hidden", "no-tracking"]),
    ("coin", ["money", "cost", "coin", "price", "free"]),
    ("currency-dollar", ["money", "cost", "dollar", "pricing", "paid"]),
    ("credit-card-off", ["free", "no-subscription", "zero-cost", "paywall"]),
    ("tag", ["price-tag", "tag", "pricing", "label", "paywall"]),
    ("wallet", ["money", "wallet", "budget", "cost"]),
    ("receipt", ["invoice", "cost", "pricing", "subscription"]),
    ("tool", ["tools", "wrench", "build", "fix", "cli"]),
    ("settings", ["config", "settings", "automation", "tools"]),
    ("hammer", ["build", "compile", "tools", "create"]),
    ("rocket", ["rocket", "launch", "fast", "speed", "deploy"]),
    ("bolt", ["fast", "speed", "zap", "energy", "instant"]),
    ("flame", ["viral", "trending", "hot", "hype"]),
    ("chart-line", ["chart", "growth", "analytics", "trending"]),
    ("chart-bar", ["chart", "stats", "benchmark", "data"]),
    ("trending-up", ["growth", "viral", "trending", "chart"]),
    ("search", ["search", "magnifying-glass", "inspect", "find"]),
    ("zoom-scan", ["inspect", "scan", "verify", "magnifying-glass"]),
    ("bug", ["bug", "debug", "error", "fix", "inspect"]),
    ("alert-triangle", ["warning", "alert", "danger", "stop"]),
    ("ban", ["block", "no", "stop", "limit", "forbidden"]),
    ("check", ["done", "verify", "pass", "ok"]),
    ("bulb", ["idea", "thinking", "concept", "insight"]),
    ("speakerphone", ["shouting", "announce", "viral", "social"]),
    ("microphone", ["voice", "audio", "speech", "whisper", "kokoro"]),
    ("volume", ["sound", "sfx", "audio", "voice"]),
    ("mood-surprised", ["surprised", "reaction", "shock", "people"]),
    ("mood-happy", ["happy", "celebrate", "people", "reaction"]),
    ("users", ["people", "team", "community", "audience"]),
    ("user-check", ["creator", "approval", "human", "people"]),
    ("video", ["video", "reel", "tiktok", "render"]),
    ("subtitles", ["captions", "transcript", "subtitles", "text"]),
    ("book", ["docs", "read", "learn", "guide"]),
    ("layers-intersect", ["layers", "stack", "container", "architecture"]),
    ("gauge", ["benchmark", "speed", "fast", "performance"]),
    ("refresh", ["sync", "update", "loop", "pipeline"]),
    ("scissors", ["cut", "edit", "trim", "clip"]),
    ("clock", ["time", "schedule", "seconds", "timer"]),
    ("download", ["download", "fetch", "local", "save"]),
    ("upload", ["publish", "upload", "deploy", "share"]),
    ("world", ["web", "browser", "link", "url"]),
    # Additional curated stroked tech, reaction, and object icons
    ("api", ["api", "endpoint", "backend", "server", "http"]),
    ("app-window", ["app", "desktop", "window", "ui", "software"]),
    ("archive", ["archive", "nup", "pack", "extract", "storage"]),
    ("arrows-shuffle", ["rotate", "random", "mix", "shuffle", "pipeline"]),
    ("award", ["winner", "best", "top", "trophy", "reward"]),
    ("binary-tree", ["tree", "structure", "nodes", "pipeline", "files"]),
    ("box", ["container", "package", "box", "unboxing"]),
    ("brand-rust", ["rust", "native", "fast", "compiler"]),
    ("browser", ["browser", "chrome", "web", "page"]),
    ("cash", ["money", "cash", "revenue", "paid"]),
    ("certificate", ["license", "mit", "cc0", "verified"]),
    ("chart-pie", ["chart", "analytics", "share", "stats"]),
    ("checklist", ["tasks", "spec", "steps", "verify"]),
    ("cloud-lock", ["privacy", "cloud", "security", "lock"]),
    ("command", ["command", "shortcut", "cli", "terminal"]),
    ("compass", ["explore", "research", "search", "discover"]),
    ("copy", ["duplicate", "clone", "copy", "repo"]),
    ("device-desktop", ["desktop", "local", "computer", "app"]),
    ("device-mobile", ["mobile", "phone", "tiktok", "vertical"]),
    ("discount", ["price", "cost", "discount", "free"]),
    ("ear", ["listen", "audio", "voice", "whisper"]),
    ("edit", ["script", "write", "edit", "author"]),
    ("file-code", ["source", "code", "script", "file"]),
    ("filter", ["filter", "curate", "rank", "clean"]),
    ("fingerprint", ["security", "identity", "hash", "sha256"]),
    ("folder-open", ["folder", "extract", "browse", "files"]),
    ("git-merge", ["merge", "git", "release", "branch"]),
    ("git-pull-request", ["pr", "github", "review", "code"]),
    ("hand-stop", ["stop", "block", "captcha", "approval"]),
    ("headphones", ["audio", "sfx", "listen", "sound"]),
    ("heart", ["likes", "engagement", "viral", "love"]),
    ("keyframe", ["animation", "motion", "remotion", "frame"]),
    ("layout", ["layout", "ui", "design", "safe-zone"]),
    ("link", ["url", "link", "reel", "social"]),
    ("list-check", ["checklist", "spec", "rules", "done"]),
    ("message-circle", ["comments", "caption", "chat", "social"]),
    ("palette", ["theme", "paper", "color", "design"]),
    ("plug", ["plugin", "mcp", "integration", "tool"]),
    ("puzzle", ["module", "component", "plugin", "build"]),
    ("radar", ["scan", "research", "trending", "discover"]),
    ("scale", ["license", "legal", "compare", "balance"]),
    ("shield-off", ["warning", "unprotected", "risk", "exposed"]),
    ("sparkles-2", ["ai", "magic", "effect", "new"]),
    ("stack-2", ["layers", "stack", "scene", "architecture"]),
    ("stars", ["viral", "highlight", "featured", "quality"]),
    ("tags", ["tags", "keywords", "metadata", "paywall"]),
    ("target", ["goal", "focus", "metric", "hook"]),
    ("terminal", ["cli", "shell", "command", "run"]),
    ("thumb-up", ["approve", "approval", "like", "good"]),
    ("tools", ["tools", "utility", "build", "engine"]),
    ("trash", ["cleanup", "delete", "remove", "temp"]),
    ("trophy", ["win", "top", "viral", "best"]),
    ("wand", ["magic", "automation", "transform", "ai"]),
    ("wave-sine", ["audio", "waveform", "sound", "voice"]),
    ("zoom-in", ["inspect", "search", "detail", "check"]),
]

# Curated Phosphor icons (~35 icons, MIT)
CURATED_PHOSPHOR_ICONS: list[tuple[str, list[str]]] = [
    ("robot", ["agent", "ai", "bot", "robot"]),
    ("brain", ["ai", "thinking", "brain", "neural"]),
    ("cpu", ["cpu", "chip", "compute", "local"]),
    ("terminal-window", ["terminal", "cli", "command", "shell"]),
    ("code", ["code", "programming", "script", "repo"]),
    ("git-branch", ["git", "repo", "open-source", "branch"]),
    ("hard-drives", ["server", "backend", "storage", "host"]),
    ("database", ["database", "cache", "data"]),
    ("lock-key", ["lock", "security", "paywall", "privacy"]),
    ("lock-key-open", ["unlock", "free", "open", "access"]),
    ("shield-check", ["security", "verify", "safe", "shield"]),
    ("coins", ["money", "cost", "coins", "pricing"]),
    ("tag", ["price-tag", "tag", "paywall", "label"]),
    ("credit-card", ["subscription", "paywall", "card", "money"]),
    ("wrench", ["tools", "wrench", "build", "fix"]),
    ("rocket-launch", ["rocket", "launch", "fast", "deploy"]),
    ("lightning", ["fast", "speed", "zap", "instant"]),
    ("fire", ["viral", "hot", "trending"]),
    ("chart-line-up", ["chart", "growth", "trending"]),
    ("chart-bar", ["chart", "stats", "benchmark"]),
    ("magnifying-glass", ["search", "magnifying-glass", "inspect"]),
    ("bug", ["bug", "error", "debug"]),
    ("warning", ["warning", "alert", "stop"]),
    ("lightbulb", ["idea", "thinking", "insight"]),
    ("megaphone", ["shouting", "announce", "viral"]),
    ("microphone", ["voice", "audio", "speech"]),
    ("sparkle", ["ai", "magic", "sparkles", "new"]),
    ("film-strip", ["video", "reel", "render", "tiktok"]),
    ("closed-captioning", ["captions", "subtitles", "transcript"]),
    ("book-open", ["docs", "reading", "learn"]),
    ("stack", ["layers", "stack", "container"]),
    ("gauge", ["benchmark", "speed", "fast"]),
    ("browsers", ["browser", "web", "ui"]),
    ("globe", ["web", "link", "url", "world"]),
    ("check-circle", ["done", "verify", "pass"]),
    ("archive", ["archive", "nup", "pack", "extract"]),
    ("arrows-clockwise", ["sync", "refresh", "loop", "update"]),
    ("currency-circle-dollar", ["money", "cost", "pricing", "paid"]),
    ("desktop", ["desktop", "local", "computer", "app"]),
    ("device-mobile", ["mobile", "phone", "tiktok", "vertical"]),
    ("fingerprint", ["security", "hash", "verify", "auth"]),
    ("folder-open", ["folder", "browse", "extract", "files"]),
    ("gear", ["settings", "config", "tools", "engine"]),
    ("hand-palm", ["stop", "approval", "human", "block"]),
    ("heart", ["likes", "viral", "engagement", "community"]),
    ("palette", ["theme", "color", "paper", "design"]),
    ("plug", ["plugin", "mcp", "tool", "connect"]),
    ("sliders", ["controls", "mix", "audio", "tune"]),
    ("trend-up", ["growth", "viral", "trending", "chart"]),
    ("user-focus", ["creator", "human", "people", "target"]),
    ("waveform", ["audio", "sfx", "voice", "sound"]),
]


def _normalize_hex(color: str) -> str | None:
    c = color.strip().lower()
    if c in {"none", "transparent", "inherit", ""}:
        return None
    if c == "black":
        return "#000000"
    if c == "white":
        return "#ffffff"
    if c == "currentcolor":
        return "currentColor"
    m_hex = _HEX_COLOR_RE.fullmatch(c)
    if m_hex:
        h = m_hex.group(1)
        if len(h) == 3:
            return "#" + "".join(ch * 2 for ch in h)
        if len(h) == 4:
            return "#" + "".join(ch * 2 for ch in h[:3])
        if len(h) in {6, 8}:
            return "#" + h[:6]
        return None
    m_rgb = _RGB_COLOR_RE.fullmatch(c)
    if m_rgb:
        r, g, b = (max(0, min(255, int(m_rgb.group(i)))) for i in (1, 2, 3))
        return f"#{r:02x}{g:02x}{b:02x}"
    return None


def _rgb_metrics(hex_color: str) -> tuple[float, float]:
    """Return (luminance 0..1, saturation 0..1) for #rrggbb."""
    h = hex_color.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    mx, mn = max(r, g, b), min(r, g, b)
    sat = (mx - mn) / mx if mx > 0 else 0.0
    return lum, sat


def inspect_svg_colors_and_drawability(svg_text: str) -> dict[str, Any]:
    """List every color in SVG, select darkest -> ink_color, one chromatic -> accent_color, and check drawable."""
    counts: Counter[str] = Counter()
    for match in _SVG_ATTR_COLOR_RE.finditer(svg_text):
        norm = _normalize_hex(match.group(1))
        if norm:
            counts[norm] += 1
    for match in _HEX_COLOR_RE.finditer(svg_text):
        norm = _normalize_hex("#" + match.group(1))
        if norm:
            counts[norm] += 1

    colors = [c for c, _ in counts.most_common()]
    if "currentColor" in colors:
        # Pure currentColor stroke SVGs normalize to currentColor as ink
        ink_color = "currentColor"
        hex_colors = [c for c in colors if c.startswith("#")]
    else:
        hex_colors = [c for c in colors if c.startswith("#")]
        ink_candidates = [c for c in hex_colors if _rgb_metrics(c)[0] <= 0.25]
        ink_color = min(ink_candidates, key=lambda c: _rgb_metrics(c)[0]) if ink_candidates else None

    chromatic = [
        c
        for c in hex_colors
        if c != ink_color and 0.12 <= _rgb_metrics(c)[0] <= 0.88 and _rgb_metrics(c)[1] >= 0.22
    ]
    accent_color = max(chromatic, key=lambda c: (_rgb_metrics(c)[1], counts[c])) if chromatic else None

    # Check if SVG uses stroked paths (suitable for evolvePath draw-on) vs filled silhouettes.
    has_paths = bool(re.search(r"<path\b", svg_text, re.IGNORECASE))
    stroke_matches = re.findall(r'\bstroke\s*=\s*["\']([^"\']+)["\']', svg_text, re.IGNORECASE)
    non_none_strokes = [s for s in stroke_matches if s.strip().lower() not in {"none", "transparent"}]
    drawable = bool(has_paths and non_none_strokes)

    return {
        "colors": colors,
        "ink_color": ink_color,
        "accent_color": accent_color,
        "drawable": drawable,
    }


def auto_tags_from_filename(filename: str) -> list[str]:
    stem = Path(filename).stem.lower()
    parts = [p for p in re.split(r"[^a-z0-9]+", stem) if len(p) >= 2]
    # Remove noisy prefixes
    return [p for p in parts if p not in {"svg", "icon", "doodle", "web", "hero"}]


def _require_svgo_env(vdir: Path) -> Path:
    """Verify Node.js, clean_svg.mjs, and installed svgo package exist."""
    if shutil.which("node") is None:
        raise ToolMissingError("Node.js is required for SVG cleaning. Install Node.js 20+.")
    script = vdir / "scripts" / "clean_svg.mjs"
    if not script.is_file():
        raise SoctraError(f"SVG cleaner script missing: {script}")
    if not (vdir / "node_modules" / "svgo").is_dir():
        raise ToolMissingError(
            f"SVGO npm dependency is not installed in '{vdir}'. Run: cd {vdir} && npm install"
        )
    return script


def run_svgo_batch(jobs: list[dict[str, Any]], video_dir: Path | None = None) -> list[dict[str, Any]]:
    vdir = video_dir or DEFAULT_VIDEO_DIR
    script = _require_svgo_env(vdir)

    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as tmp:
        json.dump(jobs, tmp)
        tmp_path = Path(tmp.name)
    try:
        proc = subprocess.run(
            ["node", str(script), "--batch", str(tmp_path)],
            cwd=str(vdir),
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise SoctraError(f"SVGO batch cleaner failed: {proc.stderr or proc.stdout}")
        return json.loads(proc.stdout)
    finally:
        tmp_path.unlink(missing_ok=True)


def extract_iconify_svgs(
    iconify_json_path: Path,
    out_dir: Path,
    icons: list[tuple[str, list[str]]],
    video_dir: Path | None = None,
) -> list[dict[str, Any]]:
    vdir = video_dir or DEFAULT_VIDEO_DIR
    script = _require_svgo_env(vdir)
    req_list = [{"name": name, "outName": f"{name}.svg"} for name, _ in icons]
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as tmp:
        json.dump(req_list, tmp)
        tmp_path = Path(tmp.name)
    try:
        proc = subprocess.run(
            ["node", str(script), "--iconify", str(iconify_json_path), str(out_dir), str(tmp_path)],
            cwd=str(vdir),
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise SoctraError(f"Iconify extraction failed: {proc.stderr or proc.stdout}")
        return json.loads(proc.stdout)
    finally:
        tmp_path.unlink(missing_ok=True)


def build_initial_library(
    open_doodles_zip: Path | None = None,
    library_dir: Path = Path("assets/library"),
    video_dir: Path | None = None,
    download_date: str | None = None,
) -> list[dict[str, Any]]:
    """Curate, clean, inspect, and index ~150+ verified MIT vector assets into assets/library/."""
    vdir = video_dir or DEFAULT_VIDEO_DIR
    today = download_date or date.today().isoformat()
    library_dir.mkdir(parents=True, exist_ok=True)
    for sub in ("people", "scenes", "objects", "icons", "licenses"):
        (library_dir / sub).mkdir(parents=True, exist_ok=True)

    # Verify license proofs exist
    for lf in ("tabler.txt", "phosphor.txt"):
        if not (library_dir / "licenses" / lf).is_file():
            raise SoctraError(f"Missing required license proof file: {library_dir / 'licenses' / lf}")

    manifest: list[dict[str, Any]] = []

    # 2. Tabler Icons (MIT, offline npm @iconify-json/tabler)
    tb_json = vdir / "node_modules" / "@iconify-json" / "tabler" / "icons.json"
    tb_out_dir = library_dir / "icons" / "tabler"
    tb_results = extract_iconify_svgs(tb_json, tb_out_dir, CURATED_TABLER_ICONS, video_dir=vdir)
    tb_tag_map = dict(CURATED_TABLER_ICONS)
    for res in tb_results:
        if not res.get("ok"):
            print(f"[skip tabler] {res.get('name')}: {res.get('error')}")
            continue
        name = res["name"]
        rel = f"icons/tabler/{name}.svg"
        out_path = library_dir / rel
        svg_text = out_path.read_text(encoding="utf-8")
        info = inspect_svg_colors_and_drawability(svg_text)
        sha = hashlib.sha256(out_path.read_bytes()).hexdigest()
        manifest.append(
            {
                "id": f"tabler-{name}",
                "file": rel,
                "original_filename": f"@iconify-json/tabler:{name}.svg",
                "sha256": sha,
                "source": "Tabler Icons (@iconify-json/tabler)",
                "family": "tabler",
                "license": "MIT",
                "license_url": "https://github.com/tabler/tabler-icons/blob/master/LICENSE",
                "license_file": "licenses/tabler.txt",
                "download_date": today,
                "tags": sorted(set(auto_tags_from_filename(name) + tb_tag_map[name] + ["icon", "line"])),
                "style": "line",
                "colors": info["colors"],
                "ink_color": info["ink_color"],
                "accent_color": info["accent_color"],
                "recolorable": True,
                "drawable": info["drawable"],
            }
        )

    # 3. Phosphor Icons (MIT, offline npm @iconify-json/ph)
    ph_json = vdir / "node_modules" / "@iconify-json" / "ph" / "icons.json"
    ph_out_dir = library_dir / "icons" / "phosphor"
    ph_results = extract_iconify_svgs(ph_json, ph_out_dir, CURATED_PHOSPHOR_ICONS, video_dir=vdir)
    ph_tag_map = dict(CURATED_PHOSPHOR_ICONS)
    for res in ph_results:
        if not res.get("ok"):
            print(f"[skip ph] {res.get('name')}: {res.get('error')}")
            continue
        name = res["name"]
        rel = f"icons/phosphor/{name}.svg"
        out_path = library_dir / rel
        svg_text = out_path.read_text(encoding="utf-8")
        info = inspect_svg_colors_and_drawability(svg_text)
        sha = hashlib.sha256(out_path.read_bytes()).hexdigest()
        manifest.append(
            {
                "id": f"phosphor-{name}",
                "file": rel,
                "original_filename": f"@iconify-json/ph:{name}.svg",
                "sha256": sha,
                "source": "Phosphor Icons (@iconify-json/ph)",
                "family": "phosphor",
                "license": "MIT",
                "license_url": "https://github.com/phosphor-icons/core/blob/main/LICENSE",
                "license_file": "licenses/phosphor.txt",
                "download_date": today,
                "tags": sorted(set(auto_tags_from_filename(name) + ph_tag_map[name] + ["icon", "flat"])),
                "style": "flat",
                "colors": info["colors"],
                "ink_color": info["ink_color"],
                "accent_color": info["accent_color"],
                "recolorable": True,
                "drawable": info["drawable"],
            }
        )

    manifest.sort(key=lambda e: (e["family"], e["id"]))
    (library_dir / "index.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    generate_contact_sheet(library_dir, manifest)
    return manifest


def _recolor_preview(svg_text: str, entry: dict[str, Any]) -> str:
    """Preview Paper & Ink theme mapping (ink -> #14110F, accent -> #E8452C, currentColor -> #14110F)."""
    from soctra.assets import recolor_svg_text

    return recolor_svg_text(
        svg_text,
        "#14110F",
        "#E8452C",
        ink_source=entry.get("ink_color"),
        accent_source=entry.get("accent_color"),
    )


def generate_contact_sheet(library_dir: Path, manifest: list[dict[str, Any]] | None = None) -> Path:
    """Generate one interactive HTML contact sheet with thumbnails, id, family, flags, and tags."""
    entries = manifest if manifest is not None else json.loads((library_dir / "index.json").read_text(encoding="utf-8"))
    families = sorted({e["family"] for e in entries})

    cards_html: list[str] = []
    for e in entries:
        svg_path = library_dir / e["file"]
        raw_svg = svg_path.read_text(encoding="utf-8") if svg_path.is_file() else ""
        preview_svg = _recolor_preview(raw_svg, e) if e.get("recolorable") else raw_svg
        # Prefix preview IDs so inline SVG cards never collide in the HTML document
        safe_pref = re.sub(r"[^a-zA-Z0-9_-]", "_", e["id"])
        preview_svg = re.sub(r'\bid="([^"]+)"', rf'id="{safe_pref}_\1"', preview_svg)
        preview_svg = re.sub(r'url\(#([^)]+)\)', rf'url(#{safe_pref}_\1)', preview_svg)

        swatches = "".join(
            f'<span class="sw" title="{html.escape(c)}" style="background:{html.escape(c if c != "currentColor" else "#14110F")}"></span>'
            for c in e.get("colors", [])[:6]
        )
        tags_str = ", ".join(e.get("tags", [])[:8])
        badges = (
            f'<span class="b">{html.escape(e["family"])}</span>'
            f'<span class="b">{html.escape(e["style"])}</span>'
            f'<span class="b">{html.escape(e["license"])}</span>'
            + ('<span class="b ok">recolorable</span>' if e.get("recolorable") else '<span class="b">fixed</span>')
            + ('<span class="b draw">drawable</span>' if e.get("drawable") else '<span class="b">pop-in</span>')
        )
        cards_html.append(
            f'<div class="card" data-family="{html.escape(e["family"])}" data-tags="{html.escape(e["id"] + " " + tags_str)}">'
            f'  <div class="thumb">{preview_svg}</div>'
            f'  <div class="meta">'
            f'    <div class="id">{html.escape(e["id"])}</div>'
            f'    <div class="badges">{badges}</div>'
            f'    <div class="swatches">{swatches}</div>'
            f'    <div class="tags">{html.escape(tags_str)}</div>'
            f'  </div>'
            f'</div>'
        )

    filter_btns = '<button class="btn active" onclick="filterFam(\'all\', this)">All ({})</button>'.format(len(entries))
    for fam in families:
        cnt = sum(1 for e in entries if e["family"] == fam)
        filter_btns += f'<button class="btn" onclick="filterFam(\'{html.escape(fam)}\', this)">{html.escape(fam)} ({cnt})</button>'

    html_doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Soctra Asset Library Contact Sheet ({len(entries)} assets)</title>
<style>
  body {{ margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #F2EDE4; color: #14110F; padding: 24px; }}
  header {{ display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; border-bottom: 2px solid #14110F; padding-bottom: 16px; margin-bottom: 20px; }}
  h1 {{ margin: 0; font-size: 24px; }}
  .controls {{ display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }}
  input {{ padding: 8px 12px; border: 2px solid #14110F; border-radius: 6px; background: #FBF8F2; font-size: 14px; min-width: 220px; }}
  .btn {{ padding: 7px 12px; border: 2px solid #14110F; border-radius: 6px; background: #FBF8F2; cursor: pointer; font-weight: 600; }}
  .btn.active {{ background: #E8452C; color: #FFF8F0; }}
  .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }}
  .card {{ background: #FBF8F2; border: 2px solid #14110F; border-radius: 10px; box-shadow: 5px 5px 0 #14110F; padding: 12px; display: flex; flex-direction: column; gap: 10px; }}
  .thumb {{ height: 150px; display: flex; align-items: center; justify-content: center; background: #F2EDE4; border-radius: 6px; padding: 10px; overflow: hidden; }}
  .thumb svg {{ max-width: 100%; max-height: 100%; width: auto; height: auto; }}
  .id {{ font-family: ui-monospace, monospace; font-weight: 700; font-size: 12px; word-break: break-all; }}
  .badges {{ display: flex; flex-wrap: wrap; gap: 4px; }}
  .b {{ font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: #E8E1D4; color: #14110F; }}
  .b.ok {{ background: #FFD84D; }}
  .b.draw {{ background: #2B3A67; color: #FFF8F0; }}
  .swatches {{ display: flex; gap: 4px; min-height: 14px; }}
  .sw {{ width: 14px; height: 14px; border-radius: 3px; border: 1px solid #14110F; display: inline-block; }}
  .tags {{ font-size: 11px; color: #5B544B; line-height: 1.3; }}
</style>
</head>
<body>
<header>
  <div>
    <h1>Soctra Curated Asset Library — {len(entries)} Assets (Paper &amp; Ink Preview)</h1>
    <div style="font-size:13px; color:#5B544B; margin-top:4px;">Ink mapped to #14110F · Primary chromatic accent mapped to #E8452C · License proofs in assets/library/licenses/</div>
  </div>
  <div class="controls">
    <input id="q" placeholder="Filter by id or tag (e.g. lock, paywall, agent)..." oninput="applyFilter()" />
    {filter_btns}
  </div>
</header>
<div class="grid" id="grid">
  {''.join(cards_html)}
</div>
<script>
let curFam = 'all';
function filterFam(f, btn) {{
  curFam = f;
  document.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  applyFilter();
}}
function applyFilter() {{
  const q = document.getElementById('q').value.trim().toLowerCase();
  document.querySelectorAll('.card').forEach(c => {{
    const famOk = curFam === 'all' || c.dataset.family === curFam;
    const txtOk = !q || c.dataset.tags.toLowerCase().includes(q);
    c.style.display = (famOk && txtOk) ? 'flex' : 'none';
  }});
}}
</script>
</body>
</html>
"""
    out = library_dir / "contact-sheet.html"
    out.write_text(html_doc, encoding="utf-8")
    return out
