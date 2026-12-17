# Spec 17: `motion` — Motion Rulebook, 8+ Scene Library, Keyword Captions & Automated Checks (Part B)

## Branch
`feat/motion-sound` → `develop`

## Purpose
Transform the Remotion video templates from a slide-deck look into fast, engaging, motion-first 1080×1920 vertical videos that follow an enforceable **11-point Motion Rulebook**, pair every scene with matching animated visuals (SVG/icons), highlight only meaningful keywords in safe-zone captions, and validate motion rules automatically in tests before rendering.

## Inputs
- `scenes: list[SceneSpec]` (expanded to 11 scene types, minimum 8 required by spec)
- `voice_result: VoiceResult` (audio + word timings)
- `theme.ts` (single file holding palette, bold display font, mono font, spacing, shadows, safe zones, and animation/audio tuning defaults)

## Outputs

### 1. Removed Slide-Deck Clutter & Full-Frame Safe Layout
- **Remove** the `01 / 04` corner counter, corner brand tag (`SOCTRA ENGINE`), and top progress-bar chrome from `BackgroundStage.tsx`.
- **Full-frame vertical layout**: Use the 1080×1920 canvas boldly—large display typography (`>= 64–96px` headlines/numbers), no tiny filler subtitles, no big empty areas.
- **TikTok Safe Zone**: Keep all interactive/important content and captions inside `top >= 140px`, `bottom >= 420px` (clear of bottom 20% = `384px`), `left >= 64px`, `right >= 150px` (clear of TikTok right-edge action rail).

### 2. Visuals ("Show, Don't Write") + Free Icon Set
- Install `lucide-react` (MIT license, recorded in `ASSETS.md`) plus custom animated SVG shapes (self-drawing arrows, pulsing nodes, locks, price tags, terminals, growth charts, robots/agents).
- Every `SceneSpec` supports `icon: str` (e.g. `"lock"`, `"tag"`, `"terminal"`, `"chart"`, `"bot"`, `"shield"`, `"globe"`, `"zap"`, `"code"`, `"sparkles"`) and **must** provide a matching visual (`icon`, `steps`, `stats`, `code`, `items`, `bars`, etc.)—never a plain text-only box.

### 3. Scene Library (11 Distinct Types — Never Same Layout Twice in a Row)
Supported `type` values in `SceneSpec` / `ScriptScene`:
1. `big_number` — Giant count-up number (`96–140px`) with label, icon, and animated burst/bar.
2. `kinetic_text` — Words slam in on beat (`spring` overshoot + settle), bold hook/statement with sweeping highlight.
3. `code` — Syntax-colored editor with typing effect, blinking cursor, and icon header.
4. `terminal` — Command-line prompt with typed command + streaming output lines.
5. `split` — Before/After (or Problem/Solution) two-zone vertical split with animated divider & icons.
6. `table` — Comparison table filling in row-by-row with active-row sweep & badges.
7. `list` — Item-by-item list where each row brings its own matching animated icon.
8. `diagram` — Node → arrow → node flow with self-drawing SVG lines, traveling pulse, and node icons.
9. `icon_grid` — Animated multi-tile grid (`2×2` or `2×3`) of icons + short labels popping in staggered.
10. `quote` — High-impact callout/quote with animated accent bar and speaker/source icon.
11. `chart` — Animated growing bar chart (`bars: [{label, value}]`) with count-up labels.
*(Backward compatibility aliases: `"popup"` maps cleanly or upgrades to `"kinetic_text"`, `"panel"` maps cleanly or upgrades to `"list"` so existing callers don't break.)*

### 4. Motion Choreography & Alive Background
- **Hook in first second**: Frame 0 starts mid-action—immediate kinetic hook (`kinetic_text` / `big_number`) + transition/reveal sound, never a static title card.
- **Short pacing**: Scenes target `2.0–4.0s` (hard warning/failure if static > 1.5s).
- **Real animation everywhere**: Spring overshoot/settle, staggered entrances, slide+scale, subtle camera push-in/drift (`scale` `1.0 -> 1.05` or gentle pan) on every scene, background/foreground parallax, counting numbers, self-drawing SVG paths, and highlight sweeps.
- **Alive background**: Slow-moving gradient + drifting grid/particles + soft glow (no flat black screen).

### 5. Smart Keyword Captions
- Python helper `soctra/captions.py` (`classify_keywords(words: list[WordTiming]) -> list[CaptionWord]`):
  - Tags each spoken word with `is_keyword: bool`.
  - Excludes common stopwords/fillers (`"a"`, `"an"`, `"the"`, `"is"`, `"are"`, `"to"`, `"of"`, `"in"`, `"for"`, `"and"`, `"or"`, `"it"`, `"this"`, `"that"`, `"with"`, `"on"`, `"at"`, `"so"`, `"but"`, `"as"`, `"by"`, `"be"`).
  - Marks nouns, action verbs, numbers, tech terms, and emphasized words as `is_keyword=True`.
- `WordCaptions.tsx` renders captions in the middle-to-lower-middle safe zone and pops **only** `is_keyword` words with scale + accent color bump (emitting `"keyword_pop"` sound events optionally at low density).

### 6. Motion Rulebook Validator (`soctra/motion_check.py`)
- `validate_motion_rules(scenes: list[SceneSpec], total_duration: float) -> list[SoundEvent]`:
  - Checks Rule 1 (no static gap `> 1.5s` without a scene cut, staged element reveal, typed line, count step, or camera/visual beat).
  - Checks Rule 2 (every scene has a visual — matching `icon`, `diagram`, `chart`, `icon_grid`, `terminal`, `code`, `split`, `table`, or `big_number` — not plain unillustrated text).
  - Checks Rule 4 (first scene starts at `0.0s`, is a hook like `kinetic_text`/`big_number`/`split`, not a polite title card).
  - Checks Rule 6 (safe-zone bounds / caption chunk length).
  - Checks Rule 8 (no two consecutive scenes have the same `type`).
  - Checks Rule 9 (no scene exceeds reasonable max static hold; warns/fails if > 6.0s without internal beats).
  - Emits exact `SoundEvent` list (scene cuts → `"transition"`, internal item/row/node reveals → `"element_appear"`, big numbers/charts → `"number_count"`, hooks/last scene → `"reveal"`/`"end_sting"`) wired straight into `soctra.sfx.plan_sound_cues`.
- Integrated into `render_video()` and `tests/test_motion_check.py` so rule violations fail before rendering!

### 7. Mandatory 0.5s Frame Quality Check
- Helper `extract_interval_frames(video_path, out_dir, interval_sec=0.5)` extracts frames every `0.5s` via `ffmpeg` on the 15–20s test render so we visually verify every 0.5s step before showing the user.

## Error Cases
- Two consecutive scenes share the same `type` -> raise `MotionRuleError(SoctraError)`.
- Any scene lacks a matching visual (`icon` or structured visual elements) -> raise `MotionRuleError`.
- Any gap between visual beats exceeds `1.5s` -> raise `MotionRuleError`.
- First scene is missing or exceeds `0.0s` start -> raise `MotionRuleError`.

## How It Will Be Tested
- **Unit tests (`tests/test_motion_check.py`, `tests/test_captions.py`, updated `tests/test_video.py`)**:
  - Keyword classifier ignores stopwords (`"the"`, `"is"`, `"a"`) and highlights meaningful terms & numbers.
  - `validate_motion_rules` fails with `MotionRuleError` when: (a) two adjacent scenes have the same type, (b) a scene has no visual/icon, (c) a scene has a `> 1.5s` static interval with no beats.
  - `validate_motion_rules` returns accurately timed `SoundEvent`s for scene transitions and staggered internal reveals.
  - `npx tsc --noEmit` passes on all 11 Remotion scene components.
- **Live 15–20s Test Video + 0.5s Frame Audit**:
  - Render a 15–20s video using the new system (with Wyzowl SFX + Kokoro voice + 6+ distinct scene types + keyword captions), export frames every `0.5s`, inspect all frames, fix any defects, and deliver a candid rule-by-rule report.
