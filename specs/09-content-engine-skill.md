# Spec 09: `soctra-content-engine` Agent Skill (Part 0)

## Branch
`docs/content-engine-skill` → `develop`

## Purpose
Provide a versioned, auto-discovered agent skill at `.agents/skills/soctra-content-engine/SKILL.md` containing the standing rules for researching trending topics on Instagram, scripting original short vertical videos, generating local voiceovers and Remotion/Blender videos, and publishing to TikTok with mandatory human approval.

## Inputs
- User request to research a topic or produce a short vertical video using the Soctra Content Engine.
- `[research]` settings from `soctra.toml`:
  - `max_reels_per_session: int = 30`
  - `max_sessions_per_day: int = 2`

## Outputs
- `.agents/skills/soctra-content-engine/SKILL.md` with valid YAML frontmatter (`name`, `description`) and structured sections:
  - **Tools used**: Playwright MCP (dedicated Chrome profile), Soctra, Remotion, Kokoro, Blender MCP (when requested).
  - **Methodology**: AI-DLC + SDD (spec first, wait for approval, keep `DECISIONS.md`).
  - **Local & privacy rule**: Everything stays local; no paid services and no uploading user data anywhere.
  - **Research rules**: Read `max_reels_per_session` and `max_sessions_per_day` from `[research]` in `soctra.toml` (defaults: 30 Reels/session, 2 sessions/day); human-paced varied pauses; estimate-only virality from visible numbers; immediate stop on captcha, warning, or login challenge.
  - **Creation & copyright rules**: Use ideas and facts only; never copy other creators' footage, voices, music, or words. Generate Kokoro voice first with sentence and word-by-word timing; build 1080×1920 minimal 2D scenes in Remotion with one theme file; sync captions; check frames for cutoff/unreadable text.
  - **Publishing rules**: Show finished video and caption first; never post to TikTok without explicit user approval.
- `[research]` config support in `soctra/config.py`, `soctra/models.py`, and `soctra.toml`.

## Error Cases
- Missing or malformed YAML frontmatter (`name`/`description`) preventing agent skill discovery.
- Invalid `[research]` budget values (`<= 0`) in `soctra.toml` -> raise `ConfigError`.

## How It Will Be Tested
- Unit tests (`tests/test_content_engine_skill.py`):
  - `.agents/skills/soctra-content-engine/SKILL.md` exists, has valid YAML frontmatter (`name: soctra-content-engine`, non-empty `description`), and contains the copyright rule, local/no-paid-services rule, `soctra.toml` `[research]` budget reference, stop-on-captcha rule, and human-approval publishing gate.
  - `load_config` loads `[research]` (`max_reels_per_session`, `max_sessions_per_day`) with defaults `(30, 2)` and raises `ConfigError` on non-positive values.
