---
name: motion-craft
description: Design and author deterministic, cinema-grade Soctra motion scenes using either the declarative Composable Motion DSL (`custom_motion` + `motion_tracks`) or bespoke React components in `video/src/custom/`.
---

# Soctra Motion Craft — Composable DSL & Bespoke Scene Sandbox

Use this skill when standard fixed templates feel repetitive and you want custom choreography, multi-beat visual metaphors, 2.5D parallax, or word-anchored motion.

## Option A (Preferred): Declarative `custom_motion` DSL (Zero TSX Edits)
Pass `type="custom_motion"` and `motion_tracks=[...]` on any `ScriptScene` / `SceneSpec` across Default, Mode 2, Mode 5, Mode 6, or Mode 7. Anchor tracks to spoken words with `atWord` (resolved automatically by `soctra.audio_envelope.resolve_scene_payload_anchors`) or explicit `atSec`.

Available atomic primitives:
- `kinetic_phrase` — per-word masked rise with decaying slide + `**italic accent**` emphasis
- `morph_card` — elevated card with optional `badge`, `icon`/`illustrationId`, and natural variable-cadence typed `subtext`
- `svg_path_diagram` — vertical node flow connected by self-drawing `@remotion/paths` `evolvePath` strokes
- `bezier_cursor` — curved cubic Bézier cursor trajectory with velocity lean & click ripple
- `split_compare` — opposing 3D-tilted Before / After cards in phase opposition
- `depth_stack` — 3D perspective card deck assembling out of depth
- `data_chart` — exponential count-up bars with tabular numerals
- `spotlight_mask` — audio-reactive radial spotlight glow
- `particle_burst` — deterministic ballistic burst (max 32 particles, zero `Math.random`)
- `svg_icon` — animated Lucide or SVGO-cleaned `ResolvedAssetIcon` (`draw-on`)

## Option B: Bespoke TSX in `video/src/custom/`
1. Create `video/src/custom/<Name>.tsx` accepting `CustomSceneProps` (`scene`, `resolvedAssets`, `audioEnvelope`).
2. Register it in `video/src/custom/registry.ts` under a unique `customId`.
3. **Hard determinism & craft rules:**
   - Pure function of `useCurrentFrame()` and `useVideoConfig()` only.
   - **Never** use `Math.random()`, `Date.now()`, `performance.now()`, `setTimeout`, or CSS `transition` / `@keyframes`. Use `seededUnit()` from `../motion` instead.
   - Use shared physics helpers from `../motion`: `SPRING_HEAVY`, `SPRING_CARD`, `SPRING_SNAPPY`, `SPRING_CHIP`, `SPRING_SLAM`, `typedTextAtFrame`, `steppedProgress`, `BezierCursor`, `CameraStage`, `ParallaxDepthLayer`, `computeFittedFontSize`.
   - Always animate compositor-safe `transform`, `opacity`, `clipPath`, and paint-only properties (never tween `width`/`height`/`top`/`left` for layout shifts).
   - Keep text inside vertical 9:16 TikTok/Reels/Shorts safe bounds.
4. Run `cd video && npx tsc --noEmit` before rendering.
5. After rendering, inspect the generated `<stem>_contact_sheet.jpg` (`soctra.motion_check.generate_contact_sheet`) and run `audit_rendered_motion()` to verify zero dead zones, clean contrast, and crisp safe-zone clearance.
