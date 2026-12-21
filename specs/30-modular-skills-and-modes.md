# Spec 30 — Modular Agent Skills & Mode Slash Commands

## Goal
Split Soctra's monolithic `.agents/skills/soctra-content-engine/SKILL.md` into focused, discoverable skills so the user can invoke any video mode directly (`/mode1` through `/mode5`) or run dedicated capability workflows (`/soctra-research`, `/soctra-analyze-ref`) without pasting directing rules every time.

## Design
1. Keep `.agents/skills/soctra-content-engine/SKILL.md` as the master router preserving all core safety, local-only, budget, copyright, and human-approval invariants.
2. Add one dedicated skill folder per existing video mode:
   - `.agents/skills/mode1/SKILL.md` — Cardless Editorial Motion (`paper`, `swiss`, `ember`) with bold editorial visual discipline (inspired by `anthropics/skills` `frontend-design`).
   - `.agents/skills/mode2/SKILL.md` — Swiss Minimalist Editorial (`style2`).
   - `.agents/skills/mode3/SKILL.md` — Blender 3D compositing (`soctra.video_3d` + `SafeBlenderMCP`).
   - `.agents/skills/mode4/SKILL.md` — Apple Keynote / Product Reveal (`apple`) enhanced with tight 20–30 s launch-video storyboard pacing rules (inspired by `latent-spaces/brag` `/brag-slim`).
   - `.agents/skills/mode5/SKILL.md` — Editorial Desk / Graph-Paper & Red-Ink Markup (`mode5` / `desk`) with complete subject-driven dynamic prop rules.
3. Add two capability skills:
   - `.agents/skills/soctra-research/SKILL.md` — Multi-platform zero-API discovery (`soctra.discovery` / `Agent-Reach`) + Instagram budget guardrails → `ResearchFact` grounding.
   - `.agents/skills/soctra-analyze-ref/SKILL.md` — Shot-by-shot reference video forensics (`soctra.ref_analysis` / `rea-video` → `VIDEO.md`) with strict copyright guardrails (structure/pacing only).
4. Add unit tests in `tests/test_content_engine_skill.py` verifying every skill has valid YAML frontmatter (`name`, `description`) and core safety/copyright rules.
