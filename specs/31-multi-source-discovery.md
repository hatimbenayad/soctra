# Spec 31 — Multi-Source Zero-API Discovery (`soctra.discovery`)

## Goal
Extend Soctra's research layer beyond Instagram Reels by providing a safe, zero-new-dependency Python adapter for `Panniantong/Agent-Reach` (`agent-reach` CLI) so agents can pull structured JSON facts from Reddit, X/Twitter, YouTube, GitHub, and web search without paid API keys.

## Design
- Module: `soctra/discovery.py`
- Dataclass: `DiscoveryItem(source, title, url, author, summary, score, published_at, raw)`
- Supported sources: `reddit`, `x`, `twitter`, `youtube`, `github`, `web`
- Functions:
  - `discover_topics(source, query, *, limit=10, binary=None, timeout_sec=30.0) -> list[DiscoveryItem]`
    - Resolves `agent-reach` via `shutil.which` (or explicit `binary`), raising `ToolMissingError` with isolated installation instructions (`uvx` / separate venv to avoid `yt-dlp` version pin conflicts) when absent.
    - Invokes subprocess strictly with `shell=False` and an explicit timeout.
    - Parses JSON list or `{"items": [...]}` / `{"results": [...]}` payloads defensively.
  - `discovery_items_to_facts(items, *, prefix="disc") -> list[ResearchFact]`
    - Converts discovered items into `ResearchFact` objects (`fact_id`, `claim`, `source_url`) directly compatible with `soctra.loops.validate_loops`.
- CLI: `soctra discover <source> <query>` prints discovered facts cleanly.
- Safety: Never executes untrusted shell strings (`shell=False`), never auto-installs packages, and keeps `pyproject.toml` free of conflicting `yt-dlp` pins.
