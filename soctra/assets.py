from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from soctra.models import SoctraError

DEFAULT_LIBRARY_DIR = Path("assets/library")
DEFAULT_MISSING_LOG = DEFAULT_LIBRARY_DIR / "missing_keywords.log"

ALLOWED_LICENSES = frozenset({"CC0-1.0", "MIT", "Apache-2.0", "ISC", "unDraw"})
VALID_STYLES = frozenset({"doodle", "flat", "line", "scene"})

# Synonym expansion so conceptual script terms match concrete visuals.
KEYWORD_SYNONYMS: dict[str, tuple[str, ...]] = {
    "paywall": ("lock", "money", "price", "price-tag", "coin", "credit-card", "wallet", "key"),
    "subscription": ("credit-card", "money", "coin", "wallet", "receipt", "lock"),
    "pricing": ("price-tag", "money", "coin", "dollar", "chart"),
    "cost": ("money", "coin", "wallet", "price-tag", "dollar"),
    "free": ("unlock", "gift", "sparkles", "open", "zap", "rocket"),
    "opensource": ("git-branch", "code", "terminal", "unlock", "github", "users"),
    "open-source": ("git-branch", "code", "terminal", "unlock", "github"),
    "agent": ("robot", "ai", "bot", "cpu", "sparkles", "brain"),
    "agents": ("robot", "ai", "bot", "cpu", "sparkles", "users"),
    "ai": ("robot", "brain", "cpu", "sparkles", "bot"),
    "automation": ("robot", "cpu", "zap", "settings", "tools"),
    "repo": ("code", "git-branch", "folder", "terminal", "file-code"),
    "repository": ("code", "git-branch", "folder", "terminal"),
    "coding": ("code", "terminal", "laptop", "bug", "cpu"),
    "cli": ("terminal", "command", "code", "laptop"),
    "backend": ("server", "database", "cloud", "cpu", "network"),
    "hosting": ("server", "cloud", "database", "globe"),
    "security": ("lock", "shield", "key", "bug", "eye-off"),
    "privacy": ("lock", "shield", "eye-off", "key"),
    "fast": ("rocket", "zap", "flame", "trending-up", "bolt"),
    "speed": ("rocket", "zap", "gauge", "bolt"),
    "growth": ("chart", "trending-up", "rocket", "bar-chart"),
    "analytics": ("chart", "bar-chart", "trending-up", "pie-chart"),
    "search": ("magnifying-glass", "search", "compass", "radar"),
    "inspect": ("magnifying-glass", "search", "eye", "bug"),
    "warning": ("alert", "shield-alert", "flame", "bug"),
    "thinking": ("bulb", "brain", "meditating", "reading", "question"),
    "surprised": ("zap", "sparkles", "shock", "alert", "unboxing"),
    "shouting": ("megaphone", "microphone", "volume", "speaker"),
    "voice": ("microphone", "audio", "speaker", "headphones"),
    "learn": ("reading", "book", "bulb", "graduation"),
    "celebrate": ("dancing", "jumping", "trophy", "sparkles", "confetti"),
    "chill": ("chilling", "coffee", "sitting", "laying", "plant"),
}

_LUCIDE_FALLBACK_MAP: dict[str, str] = {
    "paywall": "lock",
    "lock": "lock",
    "security": "shield",
    "shield": "shield",
    "key": "key",
    "money": "coins",
    "cost": "coins",
    "price": "tag",
    "agent": "bot",
    "ai": "bot",
    "robot": "bot",
    "code": "code",
    "terminal": "terminal",
    "cli": "terminal",
    "server": "server",
    "database": "database",
    "rocket": "rocket",
    "fast": "zap",
    "speed": "zap",
    "chart": "trending-up",
    "growth": "trending-up",
    "search": "search",
    "inspect": "search",
    "tools": "wrench",
    "wrench": "wrench",
    "reading": "book-open",
    "learn": "book-open",
}


@dataclass(frozen=True)
class AssetEntry:
    id: str
    file: str
    original_filename: str
    sha256: str
    source: str
    family: str
    license: str
    license_url: str
    license_file: str
    download_date: str
    tags: tuple[str, ...]
    style: str
    colors: tuple[str, ...] = ()
    ink_color: str | None = None
    accent_color: str | None = None
    recolorable: bool = False
    drawable: bool = False


@dataclass(frozen=True)
class AssetMatch:
    id: str
    file: str | None
    family: str
    style: str
    score: float
    recolorable: bool = False
    drawable: bool = False
    ink_color: str | None = None
    accent_color: str | None = None
    is_fallback: bool = False
    lucide_icon: str | None = None


def _tokenize(keywords: str | list[str] | tuple[str, ...]) -> list[str]:
    if isinstance(keywords, str):
        raw_parts = re.split(r"[\s,;/|]+", keywords.strip().lower())
    else:
        raw_parts = []
        for item in keywords:
            raw_parts.extend(re.split(r"[\s,;/|]+", str(item).strip().lower()))
    tokens = [re.sub(r"[^a-z0-9-]", "", p) for p in raw_parts if p]
    return [t for t in tokens if t]


def expand_keywords(keywords: str | list[str] | tuple[str, ...]) -> list[str]:
    """Expand input keywords using KEYWORD_SYNONYMS while keeping originals first."""
    base = _tokenize(keywords)
    seen: set[str] = set()
    expanded: list[str] = []
    for tok in base:
        if tok not in seen:
            seen.add(tok)
            expanded.append(tok)
        for syn in KEYWORD_SYNONYMS.get(tok, ()):
            if syn not in seen:
                seen.add(syn)
                expanded.append(syn)
    return expanded


def load_library(
    library_dir: Path | str | None = None,
    *,
    verify_hashes: bool = False,
) -> list[AssetEntry]:
    """Load and strictly validate assets/library/index.json and license proofs."""
    lib_root = Path(library_dir) if library_dir is not None else DEFAULT_LIBRARY_DIR
    index_path = lib_root / "index.json"
    if not index_path.is_file():
        raise SoctraError(f"Asset library manifest not found: {index_path}")

    try:
        raw = json.loads(index_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SoctraError(f"Invalid JSON in {index_path}: {exc}") from exc

    if not isinstance(raw, list):
        raise SoctraError(f"Asset manifest {index_path} must be a JSON array.")

    entries: list[AssetEntry] = []
    seen_ids: set[str] = set()
    for idx, item in enumerate(raw):
        if not isinstance(item, dict):
            raise SoctraError(f"Asset manifest entry #{idx} must be a JSON object.")
        aid = str(item.get("id", "")).strip()
        if not aid:
            raise SoctraError(f"Asset manifest entry #{idx} is missing 'id'.")
        if aid in seen_ids:
            raise SoctraError(f"Duplicate asset id '{aid}' in {index_path}.")
        seen_ids.add(aid)

        lic = str(item.get("license", "")).strip()
        if lic not in ALLOWED_LICENSES:
            raise SoctraError(
                f"Asset '{aid}' uses disallowed or unconfirmed license '{lic}'. "
                f"Allowed: {sorted(ALLOWED_LICENSES)}."
            )

        lic_url = str(item.get("license_url", "")).strip()
        if not lic_url.startswith(("http://", "https://")):
            raise SoctraError(f"Asset '{aid}' must specify a direct license_url starting with http(s)://.")

        lic_file = str(item.get("license_file", "")).strip()
        if not lic_file or not (lib_root / lic_file).is_file():
            raise SoctraError(f"Asset '{aid}' is missing local license proof file: {lib_root / lic_file}")

        rel_file = str(item.get("file", "")).strip()
        asset_path = lib_root / rel_file
        if not rel_file or not asset_path.is_file():
            raise SoctraError(f"Asset '{aid}' points to missing file: {asset_path}")

        sha = str(item.get("sha256", "")).strip().lower()
        if not re.fullmatch(r"[0-9a-f]{64}", sha):
            raise SoctraError(f"Asset '{aid}' has invalid sha256 '{sha}'.")
        if verify_hashes:
            actual = hashlib.sha256(asset_path.read_bytes()).hexdigest().lower()
            if actual != sha:
                raise SoctraError(f"Asset '{aid}' sha256 mismatch: expected {sha}, got {actual}.")

        style = str(item.get("style", "")).strip()
        if style not in VALID_STYLES:
            raise SoctraError(f"Asset '{aid}' has invalid style '{style}'. Valid: {sorted(VALID_STYLES)}.")

        tags = tuple(str(t).strip().lower() for t in item.get("tags", []) if str(t).strip())
        colors = tuple(str(c).strip() for c in item.get("colors", []) if str(c).strip())
        entries.append(
            AssetEntry(
                id=aid,
                file=rel_file,
                original_filename=str(item.get("original_filename", "")).strip(),
                sha256=sha,
                source=str(item.get("source", "")).strip(),
                family=str(item.get("family", "")).strip(),
                license=lic,
                license_url=lic_url,
                license_file=lic_file,
                download_date=str(item.get("download_date", "")).strip(),
                tags=tags,
                style=style,
                colors=colors,
                ink_color=item.get("ink_color"),
                accent_color=item.get("accent_color"),
                recolorable=bool(item.get("recolorable", False)),
                drawable=bool(item.get("drawable", False)),
            )
        )
    return entries


def _log_missing_keywords(
    keywords: list[str],
    family: str | None,
    style: str | None,
    log_path: Path,
) -> None:
    if not keywords:
        return
    try:
        log_path.parent.mkdir(parents=True, exist_ok=True)
        ts = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        line = json.dumps(
            {"ts": ts, "keywords": keywords, "family": family, "style": style},
            ensure_ascii=False,
        )
        with log_path.open("a", encoding="utf-8") as fh:
            fh.write(line + "\n")
    except OSError:
        pass


def _pick_lucide_fallback(tokens: list[str]) -> AssetMatch:
    for tok in tokens:
        if tok in _LUCIDE_FALLBACK_MAP:
            icon = _LUCIDE_FALLBACK_MAP[tok]
            return AssetMatch(
                id=f"lucide:{icon}",
                file=None,
                family="lucide",
                style="line",
                score=0.0,
                is_fallback=True,
                lucide_icon=icon,
            )
    return AssetMatch(
        id="lucide:sparkles",
        file=None,
        family="lucide",
        style="line",
        score=0.0,
        is_fallback=True,
        lucide_icon="sparkles",
    )


def find_assets(
    keywords: str | list[str] | tuple[str, ...],
    style: str | None = None,
    family: str | None = None,
    limit: int = 3,
    library_dir: Path | str | None = None,
    log_missing: bool = True,
    missing_log_path: Path | str | None = None,
) -> list[AssetMatch]:
    """Search local asset library with synonym expansion and strict family isolation.

    If `family` is provided, only assets belonging to `family` are considered; when no
    match exists in that family, falls back to a Lucide icon and logs missing keywords
    (never mixing a different illustration family).
    """
    lib_root = Path(library_dir) if library_dir is not None else DEFAULT_LIBRARY_DIR
    base_tokens = _tokenize(keywords)
    expanded = expand_keywords(keywords)
    if not expanded:
        return [_pick_lucide_fallback([])]

    entries = load_library(lib_root)
    scored: list[AssetMatch] = []
    base_set = set(base_tokens)

    for entry in entries:
        if style is not None and entry.style != style:
            continue
        if family is not None and entry.family != family:
            continue

        tag_set = set(entry.tags)
        id_parts = set(entry.id.lower().split("-"))
        score = 0.0
        for q in expanded:
            weight = 2.0 if q in base_set else 1.0
            if q in tag_set:
                score += 3.0 * weight
            elif any(q in t or t in q for t in tag_set):
                score += 1.5 * weight
            if q in id_parts:
                score += 1.5 * weight

        if score > 0:
            scored.append(
                AssetMatch(
                    id=entry.id,
                    file=entry.file,
                    family=entry.family,
                    style=entry.style,
                    score=round(score, 3),
                    recolorable=entry.recolorable,
                    drawable=entry.drawable,
                    ink_color=entry.ink_color,
                    accent_color=entry.accent_color,
                    is_fallback=False,
                    lucide_icon=None,
                )
            )

    scored.sort(key=lambda m: (-m.score, m.id))
    if scored:
        return scored[: max(1, limit)]

    if log_missing:
        log_target = Path(missing_log_path) if missing_log_path is not None else (lib_root / "missing_keywords.log")
        _log_missing_keywords(base_tokens, family=family, style=style, log_path=log_target)

    return [_pick_lucide_fallback(expanded)]


def _hex_variants(hex_color: str) -> list[str]:
    variants = [hex_color]
    if hex_color.startswith("#") and len(hex_color) == 7:
        h = hex_color[1:]
        if h[0].lower() == h[1].lower() and h[2].lower() == h[3].lower() and h[4].lower() == h[5].lower():
            variants.append(f"#{h[0]}{h[2]}{h[4]}")
    return variants


def recolor_svg_text(
    svg_text: str,
    ink_target: str,
    accent_target: str,
    *,
    ink_source: str | None = None,
    accent_source: str | None = None,
) -> str:
    """Replace recorded ink_source and accent_source colors with theme targets cleanly."""
    out = svg_text
    if ink_source:
        for v in _hex_variants(ink_source):
            out = re.compile(re.escape(v) + r"(?![0-9a-fA-F])", re.IGNORECASE).sub(ink_target, out)
    if accent_source:
        for v in _hex_variants(accent_source):
            out = re.compile(re.escape(v) + r"(?![0-9a-fA-F])", re.IGNORECASE).sub(accent_target, out)
    return out


def resolve_scene_illustrations(
    scenes: list[Any],
    *,
    library_dir: Path | str | None = None,
    active_family: str = "open-doodles",
    allow_mixed_families: bool = False,
) -> dict[str, dict[str, Any]]:
    """Validate single-family consistency and load SVG payloads for scenes with illustration_id."""
    lib_root = Path(library_dir) if library_dir is not None else DEFAULT_LIBRARY_DIR
    requested_ids = [getattr(s, "illustration_id", None) for s in scenes if getattr(s, "illustration_id", None)]
    if not requested_ids:
        return {}

    entries = load_library(lib_root)
    by_id = {e.id: e for e in entries}
    resolved: dict[str, dict[str, Any]] = {}

    for aid in requested_ids:
        if aid in resolved:
            continue
        if aid.startswith("lucide:"):
            icon_name = aid.split(":", 1)[1] or "sparkles"
            resolved[aid] = {
                "id": aid,
                "family": "lucide",
                "recolorable": False,
                "drawable": False,
                "lucideIcon": icon_name,
            }
            continue

        entry = by_id.get(aid)
        if entry is None:
            raise SoctraError(f"Requested illustration_id '{aid}' does not exist in {lib_root / 'index.json'}.")
        if not allow_mixed_families and entry.family != active_family:
            raise SoctraError(
                f"Style consistency error: illustration '{aid}' uses family '{entry.family}', "
                f"expected '{active_family}' (fall back to a 'lucide:*' icon instead of mixing families)."
            )

        svg_path = lib_root / entry.file
        resolved[aid] = {
            "id": entry.id,
            "svg": svg_path.read_text(encoding="utf-8"),
            "family": entry.family,
            "inkColor": entry.ink_color,
            "accentColor": entry.accent_color,
            "recolorable": entry.recolorable,
            "drawable": entry.drawable,
        }

    return resolved
