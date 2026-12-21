---
name: soctra-research
description: Run zero-API multi-platform research (Reddit, X, YouTube, GitHub via Agent-Reach plus budgeted Instagram Reels via Playwright) and convert verified findings into ResearchFact items for Soctra scripts.
---

# Soctra Multi-Source Research

Use this skill when the user invokes `/soctra-research` or asks to research trending topics, discussions, or factual sources before scripting a video.

## Sources & Tools
1. **Multi-platform zero-API discovery (`soctra.discovery` / `agent-reach`)**:
   - Use `soctra discover <source> <query>` or `soctra.discovery.discover_topics(source, query, limit=10)` for `reddit`, `x`, `youtube`, `github`, or `web`.
   - Convert results directly into `ResearchFact` items via `soctra.discovery.discovery_items_to_facts(items)` for `soctra.loops.validate_loops`.
   - If `agent-reach` is not installed, do **not** install it into Soctra's main environment (its `yt-dlp` pin can clash); recommend running it in an isolated `uvx` or dedicated virtualenv.
2. **Instagram Reels (dedicated Playwright profile only)**:
   - Enforce `soctra.research.ResearchBudget` (`max_reels_per_session` default `30`, `max_sessions_per_day` default `2`).
   - Run `soctra.research.check_page_safety` on page text; stop immediately on any captcha, warning, or login challenge.
   - Transcribe inspected Reels locally with `soctra.transcribe`.

## Guardrails
- **Everything stays local** — zero paid APIs, never use the user's main browser profile or personal credentials.
- **Copyright rule**: Extract ideas and verifiable facts only. Never copy another creator's script, wording, footage, or voice.
- Clearly distinguish measured facts from engagement estimates (`is_estimate=True`).
