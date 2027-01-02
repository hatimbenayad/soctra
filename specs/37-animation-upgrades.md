# Spec 37: Animation Upgrades, Composable Motion DSL, 2.5D Parallax & Motion Critic

## Objective
Substantially upgrade the visual quality, audio synchronization, expressiveness, and automated QA of AI-generated animations across all Soctra Remotion modes (`default`, `style2`, `mode5`, `mode6`, `mode7`, and Mode 8 real-voice bridge renders) while keeping everything deterministic, seek-safe, backward-compatible, and 100% local-first.

## Scope

### 1. Shared Motion Physics, Transitions & Camera Layer (`video/src/motion/`)
- Align all Remotion packages to `4.0.553` and add `@remotion/transitions`, `@remotion/noise`, and `@remotion/motion-blur`.
- `video/src/motion/physics.ts`:
  - Mass-differentiated spring presets (`SPRING_HEAVY`, `SPRING_CARD`, `SPRING_SNAPPY`, `SPRING_CHIP`, `SPRING_SLAM`).
  - Easing curves (`easeOutCubic`, `easeOutExpo`, `easeInCubic`, `easeInOutQuart`).
  - Deterministic PRNG (`seededUnit`), natural variable-cadence typing (`typedTextAtFrame`) with punctuation pauses, and realistic bursty progress (`steppedProgress`).
- `video/src/motion/cursor.tsx`:
  - `BezierCursor` arcing smoothly along cubic Bézier paths with velocity-linked tilt, hover settle, click dip, and expanding ripple.
  - `pressScaleForTarget(frame, clickFrame)` so clicked UI controls compress in lockstep with the cursor.
- `video/src/motion/camera.tsx`:
  - `CameraStage` virtual 2D/2.5D camera rig driven by `cameraFocus` (`x`, `y`, `zoom`, `drift`) plus `noise2D` handheld micro-drift from `@remotion/noise`.
  - `ParallaxDepthLayer` for subtle CSS 3D `perspective` + `translateZ` depth shift.
  - `MotionBlurBurst` for velocity-matched directional blur on fast entrances/exits.
- `video/src/motion/transitions.tsx`:
  - `SceneTransitionShell` (velocity-matched enter `easeOut` + exit `easeIn`, subtle blur burst, scale continuity).
  - `ThemeFlipIris` (smooth circular `clip-path` iris sweep for `invert` light↔dark flips instead of 1-frame snaps).
- `video/src/motion/fitText.ts`:
  - `computeFittedFontSize` wrapping `@remotion/layout-utils` `fitText` so AI-authored headlines never overflow or clip in Default, Mode 5, Mode 6, or Mode 7.

### 2. Word-Anchored & Audio-Reactive Choreography
- `soctra/audio_envelope.py`:
  - `compute_audio_envelope(audio_path, fps=30)` returns compact per-frame normalized RMS energy (`0.0..1.0`) with fast attack / gentle release smoothing.
  - `resolve_scene_anchors(scenes, words)` resolves `reveal_word`/`trigger_word` → `reveal_time` and `at_word`/`atWord` inside `callouts`, `insert_lines`, `code_annotations`, and `motion_tracks` (Unicode/Arabic-safe matching).
- `ExplainerProps.audioEnvelope?: number[]` and `video/src/utils/audioEnvelope.ts`.
- `video/src/utils/viseme.ts`: multilingual grapheme-to-viseme mapper (Latin, accented Latin, Arabic/Darija + harakat, non-Latin Unicode) modulated by per-frame `audioEnvelope` energy (resting closed in silence, expressive on vocal peaks).
- Wire `revealTime`, `resolvedAssets` (`ResolvedAssetIcon` with SVG stroke `draw-on`), and subtle `audioEnvelope` reactivity across active modes.

### 3. Composable Generative Scene Mode (`custom_motion`) & Custom Sandbox
- Add `"custom_motion"` scene type to Python (`VALID_SCENE_TYPES`, `HOOK_SCENE_TYPES`) and Remotion (`SceneType`, dispatched in Default, Mode 2, Mode 5, Mode 6, Mode 7).
- `video/src/motion/ComposableScene.tsx`: declarative JSON-safe timeline driven by `motionTracks` supporting 10 atomic primitives: `kinetic_phrase`, `morph_card`, `svg_path_diagram`, `bezier_cursor`, `split_compare`, `depth_stack`, `data_chart`, `spotlight_mask`, `particle_burst`, `svg_icon`.
- `video/src/custom/registry.ts` sandbox + `.agents/skills/motion-craft/SKILL.md` documenting strict deterministic Remotion rules for agent-authored bespoke TSX scenes.

### 4. Mode 6 Local 2.5D Parallax, Multi-Layer Staging, Callouts & I2V Clips
- `soctra/image_prep.py`:
  - `generate_depth_map(input_path, ...)` with optional local `depth_anything_v2` support and zero-dependency NumPy/Pillow saliency/alpha fallback.
  - `prepare_layered_parallax(input_path, ...)` returning foreground cutout, softly infilled background plate, and depth map PNG.
- Mode 6 (`video/src/styles/mode6/scenes.tsx` & `VisualStage.tsx`):
  - Multi-layer parallax via `layers`, optional `depthMapPath` 2.5D offset, `mediaPath` `<OffthreadVideo>` hero shots, coordinate-anchored `@remotion/paths` leader-line `callouts` (`x`, `y`, `label`, `detail`, `atSec`/`atWord`), and audio-reactive studio spotlight glow.

### 5. Closed-Loop Multimodal Motion Critic & Mode 8 Rough-Edge Fixes
- `soctra/motion_check.py`:
  - `MotionAuditReport` + `audit_rendered_motion()` separating foreground safe-zone diffs from background grid drift and detecting dead zones.
  - `generate_contact_sheet()` creating a labeled multi-beat JPEG grid (via `ffmpeg` + Pillow) for single-read VLM/human QA.
  - Keep `verify_rendered_motion()` backward-compatible returning `list[float]`.
- Mode 8 & pipeline fixes:
  - Allow audio-only `.mp4` inputs in `soctra/voice_studio/audio.py` (verified via `ffprobe` that an audio stream exists).
  - Decouple `enforce_motion_rules` (SFX planning) from `verify_motion` (frame-diff QA) in `soctra/pipeline.py`.
  - Use `min_mean_abs_diff=0.25` consistently for `default` mode in `soctra/pipeline.py`.
