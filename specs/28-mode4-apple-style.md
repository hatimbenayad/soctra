# Spec 28: Mode 4 — Apple Keynote / Product-Reveal Motion Style (`theme_mode="apple"`)

## Purpose
Add **Mode 4** (`theme_mode="apple"`), a calm, high-contrast Apple Keynote and apple.com product-reveal visual mode built strictly alongside existing Modes 1–3 with zero breaking changes to Modes 1 (`paper`/`swiss`/`ember`), 2 (`style2`), or 3 (`video_3d.py` / Blender MCP).

## Constraints & Non-Goals
- **Zero regression**: Modes 1, 2, and 3 remain untouched in behavior, props, rendering, and tests.
- **No 3D engine**: Pure 2D / 2.5D Remotion React/CSS/SVG composition (CSS perspective tilt, radial ambient glow, specular edge sweep, animated SVG callout lines).
- **Default frame rate**: `30 fps` for fast local CPU rendering, with optional `fps` override (`30` or `60`) supported via props/API.
- **Dual input workflow**: Works natively with both Kokoro-narrated scripts (`build_video_from_script` / `build_video_from_loops`) AND optional talking-head `.mp4` footage (`source_video` prop rendered with `<OffthreadVideo>` + `full`/`pip_top`/`pip_corner`/`hidden` choreography + audio passthrough).

## Visual & Motion System (`video/src/styles/apple/`)
- **Palette & Typography (`theme.ts`)**:
  - Obsidian Dark default (`#000000` / `#07070A` canvas, `#F5F5F7` primary ink, `#86868B` muted silver, single soft ambient glow per scene — electric blue `#2997FF` default, configurable `"blue" | "purple" | "amber" | "silver"`), plus Alabaster Light invert (`#F5F5F7` canvas, `#1D1D1F` ink) when `scene.invert === true`.
  - Free Google Fonts equivalent to SF Pro: `Inter` (weights `400`, `500`, `600`, `700`, `800`) with tight display tracking (`-0.035em` to `-0.045em`) + `JetBrains Mono` for specs/badges.
- **Physics & Curves (`motion.ts`)**:
  - Critically damped / near-zero-bounce springs (`"ui"`, `"hardware"`, `"subtlePop"`) + Apple cubic-beziers (`out = (0.16, 1, 0.3, 1)`, `inOut = (0.25, 0.1, 0.25, 1)`).
  - Stagger helper (`60–100ms`), `blurFocusReveal` (short 10-frame entrance blur snapping to `filter: "none"` on hold for CPU render speed), `cinematicPush` (`0.96 -> 1.02` slow continuous drift), `specularSweep` (moving highlight sheen across edges), and `parallaxLayer`.
  - Simulated frosted glass via subtle vertical translucent gradients + `1px` top specular hairline (avoiding slow CPU `backdrop-filter`).
- **6 Signature Scene Templates (`scenes.tsx`)**:
  1. `apple_hero` (also handles `kinetic_text`/`popup`): Large 2–5 word centered headline, optional gradient-clipped accent word, ambient glow, soft eyebrow & subtitle.
  2. `apple_callout` (also handles `diagram`/`list`): Centered UI/device frame or component card with animated SVG leader lines (`@remotion/paths`) pointing to crisp spec callouts and a glowing focus outline.
  3. `apple_stat` (also handles `big_number`/`stat`): Oversized ease-out count-up figure with gradient fill, subtle unit suffix, and clean supporting spec lines.
  4. `apple_compare` (also handles `split`/`table`): Two-column dark/silver spec comparison with elevated glowing rim on the winning/highlighted column.
  5. `apple_mockup` (also handles `code`/`terminal` or `mockup`/`screenshot`): Floating iPhone / Mac / window / terminal card with slight 3D CSS perspective tilt (`rotateX`/`rotateY`), deep shadow, and specular light sweep.
  6. `apple_outro`: Calm centered brand mark / headline hold with hairline divider and CTA label.
- **Vertical 9:16 Safe Box & Captions (`AppleCaptions.tsx`, `TalkingHeadLayer.tsx`)**:
  - All primary content fits inside `THEME.safeBox` (`x: 64..932`, `y: 140..1310`).
  - Frameless minimal floating captions (`Inter` SemiBold `44px`, clean drop shadow, active word bright `#F5F5F7` + subtle scale `1.04`, unspoken words muted `rgba(245,245,247,0.48)`).
  - Optional talking-head `<OffthreadVideo>` layer smoothly springs between `full`, `pip_top` (squircle `borderRadius: 44`), `pip_corner`, and `hidden`.

## Audio, Motion Check & CLI Integration
- **Subtle Apple SFX Profile (`soctra/sfx.py`)**: Add `sfx_profile="apple"` selecting only soft Wyzowl textures (`whoosh-fast-soft`, `whoosh-medium-soft`, `click-tap-soft`, `shimmer-short-soft`, `riser-1s-soft`, `sting-minimal-short`) mixed quieter (`-15.0 dB` relative to voice, `-6.0 dB` speech ducking, `density="low"`).
- **Motion Check (`soctra/motion_check.py`)**: Accept Mode 4 scene types (`apple_hero`, `apple_callout`, `apple_stat`, `apple_compare`, `apple_mockup`, `apple_outro`) and allow calm Apple holds (`max_gap_sec = 2.4` when `motion_profile="apple"`, while preserving strict `1.5s` for Modes 1 & 2).
- **JSON Plan & CLI (`soctra/apple_plan.py`, `soctra/cli.py`)**: Add `soctra render-plan <plan.json> [--out ...] [--fps 30|60]` supporting both script-driven Kokoro builds and talking-head `.mp4` inputs transcribed with `faster-whisper`.

## Tests & Verification
1. Unit tests in `tests/test_mode4_apple.py` covering `apple_*` scene validation, `apple` SFX profile selection & quieter gain, `apple_plan.py` JSON schema parsing/validation, calm motion profile vs strict Modes 1–2, and `theme_mode="apple"` props staging.
2. Full existing Python suite (`pytest -v`) and TypeScript check (`npx tsc --noEmit`) must pass with 0 failures.
3. Render a real 20–25s 1080×1920 30fps Mode 4 showcase video and visually inspect frames from every scene via `read_file`.
