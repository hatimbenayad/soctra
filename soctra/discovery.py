"""Zero-API multi-platform discovery adapter wrapping Panniantong/Agent-Reach."""

from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass, field
from typing import Any

from soctra.loops import ResearchFact
from soctra.models import SoctraError, ToolMissingError

SUPPORTED_DISCOVERY_SOURCES = frozenset({"reddit", "x", "twitter", "youtube", "github", "web"})

_SOURCE_ALIASES: dict[str, str] = {
    "twitter": "x",
    "x": "x",
    "reddit": "reddit",
    "youtube": "youtube",
    "github": "github",
    "web": "web",
}


@dataclass(frozen=True)
class DiscoveryItem:
    """Normalized research item returned by an external zero-API discovery CLI."""

    source: str
    title: str
    url: str
    author: str | None = None
    summary: str = ""
    score: int | None = None
    published_at: str | None = None
    raw: dict[str, Any] = field(default_factory=dict)


def _normalize_source(source: str) -> str:
    key = (source or "").strip().lower()
    if key not in SUPPORTED_DISCOVERY_SOURCES:
        supported = ", ".join(sorted(SUPPORTED_DISCOVERY_SOURCES))
        raise SoctraError(f"Unsupported discovery source '{source}'. Supported: {supported}.")
    return _SOURCE_ALIASES[key]


def _resolve_agent_reach_binary(binary: str | None = None) -> str:
    candidate = binary or shutil.which("agent-reach")
    if not candidate:
        raise ToolMissingError(
            "agent-reach is not installed on PATH. Install it in an isolated environment "
            "(so its yt-dlp pin does not conflict with Soctra), e.g.: "
            "uv tool install agent-reach  (or pipx install agent-reach)."
        )
    return candidate


def _coerce_int(value: Any) -> int | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value)
    if isinstance(value, str) and value.strip().lstrip("-").isdigit():
        return int(value.strip())
    return None


def parse_discovery_json(payload: str, *, source: str) -> list[DiscoveryItem]:
    """Parse JSON output from agent-reach into normalized DiscoveryItem objects."""
    normalized_source = _normalize_source(source)
    try:
        data = json.loads(payload)
    except json.JSONDecodeError as exc:
        raise SoctraError(f"agent-reach returned invalid JSON: {exc}") from exc

    if isinstance(data, list):
        records = data
    elif isinstance(data, dict):
        records = data.get("items") or data.get("results") or data.get("data") or []
        if not isinstance(records, list):
            raise SoctraError("agent-reach JSON payload did not contain a list of items.")
    else:
        raise SoctraError("Unexpected agent-reach JSON root type.")

    items: list[DiscoveryItem] = []
    for entry in records:
        if not isinstance(entry, dict):
            continue
        title = str(entry.get("title") or entry.get("name") or entry.get("text") or "").strip()
        url = str(entry.get("url") or entry.get("link") or entry.get("html_url") or "").strip()
        summary = str(
            entry.get("summary")
            or entry.get("description")
            or entry.get("snippet")
            or entry.get("body")
            or ""
        ).strip()
        if not title and summary:
            title = summary[:120]
        if not title and not url:
            continue
        author_raw = entry.get("author") or entry.get("user") or entry.get("channel")
        author = str(author_raw).strip() if author_raw else None
        score = _coerce_int(
            entry.get("score")
            if entry.get("score") is not None
            else entry.get("likes", entry.get("stars", entry.get("stargazers_count")))
        )
        published = entry.get("published_at") or entry.get("created_at") or entry.get("date")
        items.append(
            DiscoveryItem(
                source=normalized_source,
                title=title,
                url=url,
                author=author,
                summary=summary,
                score=score,
                published_at=str(published).strip() if published else None,
                raw=entry,
            )
        )
    return items


def discover_topics(
    source: str,
    query: str,
    *,
    limit: int = 10,
    binary: str | None = None,
    timeout_sec: float = 30.0,
) -> list[DiscoveryItem]:
    """Run agent-reach safely (shell=False) to fetch structured topic candidates."""
    normalized = _normalize_source(source)
    clean_query = (query or "").strip()
    if not clean_query:
        raise SoctraError("Discovery query cannot be empty.")
    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1 or limit > 100:
        raise SoctraError("Discovery limit must be an integer between 1 and 100.")
    if timeout_sec <= 0:
        raise SoctraError("timeout_sec must be positive.")

    bin_path = _resolve_agent_reach_binary(binary)
    cmd = [bin_path, "search", normalized, clean_query, "--limit", str(limit), "--json"]

    try:
        proc = subprocess.run(
            cmd,
            shell=False,
            capture_output=True,
            text=True,
            timeout=timeout_sec,
            check=False,
        )
    except FileNotFoundError as exc:
        raise ToolMissingError(f"Discovery binary not found: {bin_path}") from exc
    except subprocess.TimeoutExpired as exc:
        raise SoctraError(f"agent-reach timed out after {timeout_sec:g}s for '{clean_query}'.") from exc
    except OSError as exc:
        raise SoctraError(f"Failed to execute agent-reach: {exc}") from exc

    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip() or f"exit code {proc.returncode}"
        raise SoctraError(f"agent-reach search failed ({normalized}): {detail[:300]}")

    return parse_discovery_json(proc.stdout, source=normalized)[:limit]


def discovery_items_to_facts(
    items: list[DiscoveryItem],
    *,
    prefix: str = "disc",
) -> list[ResearchFact]:
    """Convert DiscoveryItem results into ResearchFact items for soctra.loops."""
    clean_prefix = (prefix or "disc").strip()
    facts: list[ResearchFact] = []
    for idx, item in enumerate(items, start=1):
        claim_parts = [item.title]
        if item.summary and item.summary.lower() != item.title.lower():
            claim_parts.append(item.summary[:240])
        claim = " — ".join(p for p in claim_parts if p).strip()
        if not claim:
            continue
        source_ref = item.url or f"{item.source}:{item.author or idx}"
        facts.append(
            ResearchFact(
                fact_id=f"{clean_prefix}_{idx}",
                claim=claim,
                source=source_ref,
            )
        )
    return facts
