---
name: soctra-analyze-ref
description: Reverse-engineer a reference video's shot pacing, transitions, and production methods via rea-video / VIDEO.md to inform Soctra visual style and mode selection without copying copyrighted content.
---

# Soctra Reference Video Forensics (`VIDEO.md`)

Use this skill when the user invokes `/soctra-analyze-ref` or shares a reference video / `VIDEO.md` file to study its pacing, visual rhythm, or composition style.

## Workflow
1. **Analyze or parse**:
   - Run `soctra analyze-ref <path>` or `soctra.ref_analysis.analyze_reference_video(Path(...))`.
   - If given an existing `VIDEO.md` file, Soctra parses it completely offline with zero external tools.
   - If given a raw video file (`.mp4`, `.mov`, `.webm`), Soctra invokes the optional `rea-video` CLI (`shell=False`) to produce `VIDEO.md` and extract `RefVideoReport` (shot count, average/min/max shot duration, production-method mix, OCR cues, and recommended Soctra mode).
2. **Translate structure into an original Soctra plan**:
   - Use the pacing metrics (`avg_shot_duration`, beat cadence) to tune scene lengths and `soctra.motion_check` rules.
   - Map `suggested_mode` (`mode5`, `mode6`, `mode7`, `style2`, or `default`) to the corresponding `/default-mode`, `/mode2`, `/mode5`, `/mode6`, or `/mode7` skill.

## Strict Copyright & Safety Guardrails
- **Structure and pacing only**: Never copy another creator's footage, voice, music, avatar, brand marks, or exact wording.
- **Safety**: Only invoke `rea-video` if the user explicitly installed it (ideally in an isolated venv); never auto-download or execute untrusted binaries.
