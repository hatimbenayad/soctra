# Spec 11: `video` — Remotion 2D Vertical Video Templates (Part 2)

## Branch
`feat/video-remotion` → `develop`

## Purpose
Provide a Remotion (`1080×1920`, 9:16, 30 fps) template library in `video/` for the minimal 2D panel style—with all colors, typography, and safe-zone margins in a single `theme.ts` file—plus a Python render wrapper (`soctra/video.py`) that syncs scenes and word-by-word captions to Kokoro's `.wav` and `.timing.json`.

## Inputs
- `scenes: list[SceneSpec]` (each scene: `type` in `{"panel", "code", "table", "popup"}`, `title`, optional `body`/`lines`, `code`, `language`, `headers`, `rows`, `start`, `end`)
- `voice_result: VoiceResult` (or `audio_path: Path` + `timing_json_path: Path`)
- `output_path: Path` (target `.mp4` file)
- Optional `theme_mode: "dark" | "light"` (default `"dark"`)

## Outputs
- `video/` Remotion project:
  - `video/package.json`, `video/tsconfig.json`, `video/remotion.config.ts`
  - `video/src/theme.ts` — single theme file controlling palette, fonts, sizes, and TikTok 9:16 safe zones
  - `video/src/components/PanelCard.tsx` — minimal flat panel with headline + readable body/bullets
  - `video/src/components/CodeCard.tsx` — code card with optional language/filename pill
  - `video/src/components/TableCard.tsx` — small, high-contrast table
  - `video/src/components/PopupBadge.tsx` — short animated callout pop-up
  - `video/src/components/WordCaptions.tsx` — word-by-word highlighted captions synced to `timing.json`
  - `video/src/ExplainerVideo.tsx` & `video/src/Root.tsx` — main 1080×1920 composition with dynamic duration from `total_duration`
- `soctra/video.py`:
  - `SceneSpec` dataclass and `render_video(scenes, voice_result, output_path, ...) -> Path`
  - Copies/stages audio into Remotion `public/` for deterministic bundling, passes props JSON to `npx remotion render`, and cleans up staged temp files.

## Error Cases
- `node` or `npx` not found on `PATH` -> raise `ToolMissingError`.
- `video/node_modules` missing -> raise `ToolMissingError("Remotion dependencies not installed. Run: cd video && npm install")`.
- Empty `scenes` or missing `audio_path` / `timing_json_path` -> raise `SoctraError`.
- `remotion render` exits non-zero -> raise `SoctraError` with plain-language render error.

## How It Will Be Tested
- **Unit tests (`tests/test_video.py`)** with mocked `subprocess.run` and `shutil.which`:
  - Validates `SceneSpec` serialization, props JSON generation, `npx remotion render` command args, missing `node`/`node_modules` -> `ToolMissingError`, and empty scenes -> `SoctraError`.
- **Live Render Verification (before merging to `develop`)**:
  - Run `npm install` in `video/` and render a real 2-scene `1080×1920` `.mp4` using `output/kokoro_sample.wav` and `output/kokoro_sample.timing.json` so you can inspect the video and confirm before merging.

---

## v2 Upgrade — Motion, Depth & Visual Explainers (`feat/video-remotion-v2`)

### Why
The v1 templates were static: flat black background, hard cuts, every element appearing at once, and nothing that *visually explains* a process. v2 keeps the loved parts (scene structure, Kokoro voice, word-highlighted captions, single `theme.ts`) and upgrades everything visual.

### New / changed Remotion pieces (all colors, fonts and glows stay in `video/src/theme.ts`)
- `video/src/anim.ts` — shared motion helpers (`springAt`, `activeIndex`, clamp config).
- `video/src/components/BackgroundStage.tsx` — living stage: drifting grid, slow-moving radial glow, floating particles, top progress bar, title + `01 / 04` scene counter.
- `video/src/components/SceneFrame.tsx` — enter/exit transition (slide + scale + fade) wrapped around every scene.
- `PopupBadge` — kinetic word-by-word headline, growing gradient underline, bobbing badge, pulsing glow.
- `PanelCard` — numbered step badges, staggered slide-in, active-item highlight that follows the scene's progress.
- `CodeCard` — window chrome (dots), line numbers, typed-in code with syntax colors, active-line bar, blinking cursor.
- `TableCard` — sequential row entrances, pill tags in the first column, sweeping active-row highlight.
- **NEW** `DiagramCard` (`type: "diagram"`, `steps: string[]`) — vertical node → arrow → node flow with arrows that draw themselves, traveling pulse dots and an active-node glow, so the video visually explains how something works.
- **NEW** `StatCard` (`type: "stat"`, `stats: [{label, value, prefix?, suffix?}]`) — count-up numbers with animated comparison bars.

### Python API changes
- `SceneSpec` / `ScriptScene` gain `steps: list[str]` and `stats: list[dict]`.
- `VALID_SCENE_TYPES` becomes `{"panel", "code", "table", "popup", "diagram", "stat"}`.
- Validation (plain-language `SoctraError`): a `diagram` scene needs 2–6 non-empty steps; a `stat` scene needs 1–5 stats, each with a `label` and a numeric `value`.

### Tests
- `tests/test_video.py`: new scene types serialize into the props JSON; invalid `diagram` / `stat` scenes raise `SoctraError`.
- `tests/test_pipeline.py`: `ScriptScene.steps` / `stats` are passed through to the rendered `SceneSpec`s.
- Typecheck: `npx tsc --noEmit` in `video/` must pass.
- Visual check (required before merge): render stills of every scene type mid-animation, then re-render the Reel video (`DbgQSYRuP9X`) with the same narration/voice, swapping the code scene for a `diagram` scene, for the user to compare against v1.
