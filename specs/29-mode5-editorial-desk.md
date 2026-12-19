# Spec 29: Mode 5 — Editorial Desk / Graph-Paper & Red-Ink Markup (`theme_mode="mode5"` / `"desk"`)

## Purpose
Add **Mode 5** (`theme_mode="mode5"`, alias `"desk"`): a bright, tactile graph-paper desk aesthetic inspired by viral editorial whiteboard explainers (`examp.mp4`), featuring top-anchored mixed sans + crimson italic serif live narration, animated hand-drawn red-ink SVG markup, realistic desktop/UI cutouts, tactile pen/keyboard sound design, and an optional custom presenter slot — with **zero impact** on Modes 1, 2, 3, or 4.

## Design & Technical Contract
1. **Canvas & Surface (`PaperStage.tsx`, `theme.ts`)**:
   - Warm ivory engineering paper (`#F5F2EB`) with a subtle `28px` square hairline grid (`rgba(20, 20, 20, 0.05)`), soft paper vignette, and tactile drop shadows (`0 24px 60px rgba(20,18,15,0.12)`).
   - Palette: Ink `#141414`, Muted `#78746D`, Crimson Ink `#D92B2B`, Crimson Soft `rgba(217, 43, 43, 0.10)`, Dark Terminal `#16171B`, Card `#FFFFFF`.
   - Fonts (`@remotion/google-fonts`): `Inter` (`500/700/800`), `Instrument Serif` (normal + italic `400` for crimson editorial emphasis words), `JetBrains Mono` (`500/600` for `// comments`, terminals, and red tape labels).
2. **Top-Anchored Mixed-Typography Narrative Captions (`TopNarrativeCaptions.tsx`)**:
   - Replaces boxed bottom pills with top-left (`x: 64..932`, `y: 120..420`) editorial narration:
     - Tiny muted monospace comment line above (`// <scene.badge>` or `// <scene.sublabel>`).
     - Word-by-word synced lines where normal words render in bold black `Inter` (`58px`) and keyword/`reveal_word` tokens render in **crimson italic `Instrument Serif` (`68px`)** with a subtle settle pop.
3. **Hand-Drawn Crimson Red Ink Primitives (`ink.tsx`)**:
   - Deterministic SVG stroke animations driven by `@remotion/paths` (`evolvePath`):
     - `<InkStrike>` (diagonal/horizontal pen slash)
     - `<InkUnderline>` (single or double organic pen stroke)
     - `<InkCircle>` (hand-drawn oval loop around targets)
     - `<InkCrossX>` (two-stroke giant red X)
     - `<InkDashedArrow>` (curved dashed connector with arrowhead)
     - `<RedTapeBadge>` (crisp white monospace uppercase label on solid `#D92B2B` tape)
4. **8 Signature Templates (`scenes.tsx`)**:
   - **Stage 1 (Core 4)**:
     1. `desk_strike_swap` — Old term slashed with `<InkStrike>` → swaps to bold new term + double `<InkUnderline>` + floating orb/badge + `$0` pill cutout.
     2. `desk_repo_card` — GitHub / web UI paper cutout with branch bar, file tree, `<InkCircle>` around repo title, and stacked attribution strip with `<InkUnderline>`.
     3. `desk_monitor` — Minimal black desktop monitor hosting app/inbox/code/editor screens, `<InkDashedArrow>`, and bottom `<RedTapeBadge>` (`TOOL 1 · ...`).
     4. `desk_terminal_install` — Tactile 3D keycaps (`Ctrl` + `V`), dark streaming terminal window, `0% -> 100% ✓ Installed` progress bar/counter, and tool badge row.
   - **Stage 2 (Remaining 4)**:
     5. `desk_torn_paper` — Stacked torn-edge paper code snippets crossed out by `<InkCrossX>`, or a printed guide card with red-framed prompt box.
     6. `desk_key_card` — Big `1 × KEY` typography + dark `.env` input field typing in masked key characters + solid red `FREE` stamp.
     7. `desk_fallback_diagram` — Desktop monitor with Cloud → Local dashed topology, OS `No internet access` toast, `<InkCrossX>` over cloud, `<InkCircle>` on `LOCAL`, and red-underlined bottom takeaway.
     8. `desk_social_cta` — Dark social comment/DM preview card with typed keyword, `<InkCircle>` on reply, and attached repo/guide card.
   - Standard scene types (`kinetic_text`, `split`, `diagram`, `big_number`, `code`, `terminal`, `popup`) map cleanly onto these templates so existing scripts work in Mode 5 out of the box.
5. **Optional Presenter Slot**:
   - Bottom-right remains **clean by default** (keeping TikTok UI safe zone clear and avoiding copying any reference creator's avatar).
   - Optional `presenter_image` prop (`Path` staged into `video/public/` when provided) renders a user-supplied custom PNG/SVG avatar in the bottom-right corner with subtle breathing drift.
6. **Voice Cadence & Tactile Desk SFX (`pipeline.py`, `sfx.py`, `motion_check.py`)**:
   - Mode 5 automatically uses a snappier Kokoro cadence (`speed = 1.07` when `theme_mode in {"mode5", "desk"}` and config speed is default `1.0`), leaving Modes 1–4 completely unchanged at `1.0`.
   - New `profile="desk"` in `soctra/sfx.py` maps reveals/annotations to Wyzowl CC0 `writing-marker-draw`, `writing-pen-tick`, `writing-marker-tick`, `keyboard-letter-soft`, `keyboard-return-medium`, `swish-medium`, and `tone-ding-high`.
   - `soctra render-plan` supports `"theme_mode": "mode5"` (or `"desk"`) seamlessly alongside Mode 4.

## Subject-Driven Dynamic Composition (No Hardcoded Topic Props)
Every Mode 5 template must adapt dynamically to whatever subject the video covers (code, databases, finance, security, science, hardware, AI, design, etc.) via optional per-scene props:
- `visual_kind`: `"none" | "icon" | "screenshot" | "badge_grid" | "chart" | "orb"` (defaults to `"icon"` or `"none"` — **never forces an AI orb** unless explicitly requested).
- `screen_kind` (for `desk_monitor`): `"app" | "code" | "inbox" | "chart" | "calendar" | "screenshot"`.
- `ink_markup`: `"auto" | "strike" | "circle" | "underline" | "double_underline" | "cross_x" | "arrow" | "none"`.
- `desk_meta` (`dict[str, Any]` → `deskMeta`): subject-specific overrides including `icon` (Lucide icon name), `orb_label`, `show_progress`, `progress_label`, `show_keycaps`, `stamp`, `diagram` (`top_label`, `top_status`, `left_node`, `left_sub`, `right_node`, `right_sub`, `toast_title`, `toast_sub`, `cross_top`, `circle_right`), and `bars` for monitor charts.
- `.agents/skills/soctra-content-engine/SKILL.md` documents the Mode 5 directing guide so any AI agent composes topic-relevant props instead of repeating generic placeholders.

## Tests & Verification
- Unit tests in `tests/test_mode5_desk.py` covering all 8 `desk_*` scene types, `profile="desk"` pen/keyboard SFX selection, Mode 5 `1.07` speed bump (and Mode 1–4 preservation at `1.0`), `presenter_image` staging, and `load_apple_plan` / `render_plan` Mode 5 support.
- Full `pytest -q` and `npx tsc --noEmit` must pass with 0 failures.
- Render a real 30fps Mode 5 showcase video exercising all 8 templates and visually inspect extracted check frames via `read_file`.
