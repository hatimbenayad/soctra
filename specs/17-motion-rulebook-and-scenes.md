# Spec 17: `motion` — Staged Motion Rulebook, 8+ Scene Library, Keyword Captions & Frame-Diff Check (Part B)

## Branch
`feat/motion-sound` → `develop`

## Purpose
Replace the slide-deck look with fast, engaging, motion-first 1080×1920 videos built in **two stages**, paired with matching animated icons/SVGs, smart 1–2-keyword-per-chunk captions in the TikTok safe zone, and an automated **rendered-frame pixel-diff motion check** on 0.5s intervals.

## Build Stages
- **Stage 1** (build, render 15–20s test video twice — with and without SFX — inspect 0.5s frames, show user):
  1. Remove slide-deck clutter (`01 / 04` counter, corner brand tag, top progress bar).
  2. Alive background (slow-moving gradient, drifting grid/particles, glow, foreground/background parallax) + subtle continuous camera push-in/drift on every scene.
  3. Install `lucide-react` (check its actual `LICENSE` file — e.g. `ISC` — and record in `ASSETS.md`) + custom animated SVG visuals ("show, don't write").
  4. Smart keyword captions (`soctra/captions.py` + `WordCaptions.tsx`): **strictly capped at 1–2 highlighted words per chunk**, prioritizing **numbers, tech terms, and action verbs** (never stopwords like `"a"`, `"the"`, `"is"`), placed in the middle-to-lower-middle TikTok safe zone (clear of bottom 20% and right edge).
  5. First **3 upgraded scene types**:
     - `kinetic_text` (hook-first slamming typography + gradient underline + matching animated SVG icon)
     - `big_number` (giant count-up hero metric + bar/ring + icon)
     - `diagram` (node → self-drawing arrow → node with traveling pulse + per-node icons)
  6. Motion rulebook validator + **real rendered-frame 0.5s diff check** (`soctra/motion_check.py`).
- **Stage 2** (after Stage 1 video approval):
  - Add the remaining scene types so the library has **11 distinct types** (8+ required): `code`, `terminal`, `split` (before/after), `table`, `list` (item-by-item with per-item icons), `icon_grid`, `quote`, and `chart` (animated growing chart), and render/audit again.

## Inputs
- `scenes: list[SceneSpec]` with structured data (`steps`/`stats`/`bars`/`code`/`number`) and optional opt-in `icon: str` / `illustration_id: str` (never required unless requested).
- `voice_result: VoiceResult` (`audio_path`, `words`, `total_duration`).
- `video/src/theme.ts` (all colors, fonts, safe zones, shadows, and motion presets in one file).

## Outputs
- `soctra/captions.py`:
  - `CaptionWord(word: str, start: float, end: float, is_keyword: bool)`
  - `classify_caption_keywords(words: list[WordTiming], chunk_size: int = 5, max_highlights_per_chunk: int = 2) -> list[CaptionWord]`:
    - Splits into chunks (`chunk_size` words), excludes stopwords, scores candidates (numbers > tech terms/CamelCase/acronyms > strong action verbs > nouns), and selects at most `max_highlights_per_chunk` (1–2) words per chunk.
- `soctra/motion_check.py`:
  - `MotionRuleError(SoctraError)`
  - `validate_motion_rules(scenes: list[SceneSpec], total_duration: float) -> list[SoundEvent]`:
    - Enforces: first scene starts at `0.0s` as a hook (not a title card); no two consecutive scenes share the same `type`; structured scenes have their data (`steps`, `number`/`stats`, `code`, etc.) while typography/text scenes do not require icons; no internal beat gap `> 1.5s`.
  - `extract_interval_frames(video_path: Path, out_dir: Path, interval_sec: float = 0.5) -> list[Path]`:
    - Uses `ffmpeg` (`fps=2`) to export frames every `0.5s`.
  - `verify_rendered_motion(frames: list[Path], min_mean_abs_diff: float = 0.5) -> list[float]`:
    - Compares consecutive `0.5s` frames (downscaled grayscale pixel diff via `ffmpeg` / `numpy` or `PIL`); **fails with `MotionRuleError` if any pair of neighboring frames is almost identical** (`mean_abs_diff < min_mean_abs_diff`), catching truly static/boring renders that structural checks miss!

## Error Cases
- Two neighboring `0.5s` rendered frames are nearly identical -> raise `MotionRuleError`.
- Two consecutive scenes share the same `type` -> raise `MotionRuleError`.
- Any structured scene lacks its required data (`steps`, `number`/`stats`, `code`, etc.) -> raise `MotionRuleError`.
- Any caption chunk highlights `> 2` words or highlights stopwords -> rejected by caption tests.

## How It Will Be Tested
- **Unit tests (`tests/test_captions.py`, `tests/test_motion_check.py`, `tests/test_video.py`)**:
  - `classify_caption_keywords` highlights 1–2 words per chunk, prioritizes numbers/tech terms/verbs, and never highlights `"a"`, `"the"`, `"is"`.
  - `verify_rendered_motion` passes on frames that visibly change every 0.5s and fails with `MotionRuleError` when two consecutive 0.5s PNG/JPG frames are identical or near-identical.
  - `validate_motion_rules` catches consecutive duplicate types, missing visuals, and missing frame-0 hooks.
- **Live Render Verification (Stage 1 & Stage 2)**:
  - Render 15–20s test video (Stage 1: with & without SFX), extract 0.5s frames, pass `verify_rendered_motion`, inspect all frames visually, and deliver an honest rule-by-rule report.
