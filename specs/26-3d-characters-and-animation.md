# Spec 26: Stylized Low-Poly 3D Characters, Rigs, Expressions & Interactions

## Branch
`feat/3d-cartoon-mode` → `develop`

## Purpose
Build the reusable stylized low-poly character system (`CartoonCharacter.tsx`) inside `video/src/styles/cartoon3d/`: rounded, chunky, toy-like proportions, large expressive eyes, deterministic facial expressions and lip-sync driven by Kokoro word timings, hierarchical limb animation, and prop hand-socket interactions.

## Modular Components (`video/src/styles/cartoon3d/`)
- `types.ts` — TypeScript definitions matching `Cartoon3DConfig`, `CharacterDef`, `CharacterActionState`, `EmotionType`, `ActionType`.
- `materials.ts` — Reusable matte toy-like PBR material factory (`roughness: 0.72–0.86`, `metalness: 0.03–0.08`, subtle `flatShading` toggle for chunky low-poly charm vs smooth rounded limbs).
- `CartoonCharacter.tsx` — Hierarchical articulated 3D character rig with strict consistency from `CharacterDef`.
- `characterAnimation.ts` — Pure frame-based (`frame`, `fps`, `words`, `beatProgress`) kinematic solver returning joint rotations, pelvis bounce, eye blink, pupil gaze offset, eyebrow transforms, mouth viseme shape, and world translation.

## Proportions & Silhouette (Toy-Like Low-Poly Aesthetic)
Total reference height at `scale = 1.0`: **`1.75` world units**:
- **Head group (`0.72` height ratio — ~41% of body height)**:
  - Slightly rounded low-poly cranium (`RoundedBox` / low-segment sphere with subtle squircle profile), rounded ears, small button nose, optional glasses/hat/headphones/antenna attached cleanly to `headGroup`.
- **Eyes & Brows (`frontHead` socket)**:
  - Large stylized sclera discs/domes + colored iris + dark pupil (`pupilOffset` tracks `look_at` target smoothly within safe eye bounds).
  - Upper/lower eyelid shutters performing periodic natural blinks every `3.2s` (single quick `0.14s` close-open pulse, phase-shifted deterministically per character index so two characters don't blink identically).
  - Thick expressive 3D capsule eyebrows rotating/translating smoothly per `emotion`.
- **Mouth Rig (`mouthSocket`)**:
  - 3D stylized mouth group switching/morphing cleanly across **viseme open factor `0..1`** and **smile/frown curve**:
    - When `character.id === speakerId` and `words` contain an active spoken word at current timestamp `t`, compute deterministic syllable-like envelope `sin^2(pi * wordProgress * syllableCycles)` scaled between `0.25` and `1.0` openness plus width modulation — zero frozen mouths during speech!
    - When silent, defaults cleanly to emotion mouth shape (smile, neutral line, small 'o' for surprise, downturned arc for sad/fear).
- **Torso & Articulated Limbs**:
  - Rounded chunky torso + collar/shirt detail (`body_color`), hips (`pants_color`).
  - Pivoted `leftShoulder` -> `leftArm` -> `leftHandSocket` and `rightShoulder` -> `rightArm` -> `rightHandSocket`.
  - Pivoted `leftHip` -> `leftLeg` -> `leftFoot` and `rightHip` -> `rightLeg` -> `rightFoot`.
  - Right and left hand sockets expose world-aligned anchors so carried props move naturally with the hand!

## 8 Emotion States (Consistent Cross-Scene Behavior)
Every emotion updates eyebrows, eye scale, pupil dilation, mouth resting curvature, head tilt, and shoulder posture deterministically:
1. `happy` — raised soft brows, warm smile curve, gentle upbeat bounce.
2. `confused` — asymmetric tilted brows (`left` up, `right` angled down), head tilt `+12deg`, slight side glance.
3. `surprised` — high arched brows, wide scaled eyes (`1.18x`), 'O' open mouth, subtle jump recoil.
4. `angry` — V-angled furrowed brows, narrowed upper lids, forward torso lean, sharp gestures.
5. `fear` — high inner-pinched brows, wide eyes, rapid subtle shiver (`sin(frame * 1.4) * 0.015`), hunched shoulders.
6. `excited` — high brows, wide bright eyes, energetic pelvis bob, lively double-arm motion.
7. `sad` — drooped outer brows, downward head pitch (`-12deg`), slumped shoulders, downward gaze.
8. `curious` — one raised brow, forward head lean (`+10deg`), pupil tracking directly onto inspected object/speaker.

## Deterministic Action Animations
- **Always-alive baseline (`idle`)**: breathing chest/torso scale (`±1.5%`), gentle head sway, subtle arm hang swing, periodic blinking. No character is ever 100% frozen.
- **`talk`**: `idle` + rhythmic explanatory hand/forearm gestures (`±18deg` phase-offset L/R) + small emphasis nods synchronized to spoken words.
- **`walk`**: smooth position interpolation from `position` -> `target_position` over beat window, opposite leg/arm swing (`±32deg`), vertical stride bounce (`abs(sin(phase)) * 0.08`), body yaw automatically facing travel direction (before settling toward `look_at`).
- **`point`**: raises right shoulder/arm smoothly toward `target_prop_id` world coordinates while torso turns slightly toward target.
- **`pickup` & `hold`**: beat phase `0..0.35` steps/leans toward prop and reaches right hand down; `0.35..1.0` smoothly lifts prop attached to `rightHandSocket` so character visibly carries it in world space.
- **`react`**: fast spring impulse (`+0.18` jump + flared arms settling cleanly via Remotion `spring({ damping: 14, stiffness: 180 })`).
- **`type`**: seated or standing leaning slightly over desk/laptop prop with rapid alternating small forearm/hand taps.
- **`celebrate`**: upward arm pump + cheerful hop.

## External GLB/GLTF Character Support
- Optional `glb_file` override on `CharacterDef` rendered via `@react-three/drei`'s `useGLTF` inside a React `ErrorBoundary` + `Suspense` fallback so broken/missing assets fall back cleanly during studio preview or fail validation before batch render.
- Procedural articulated characters share identical lighting, shadow-casting (`castShadow`, `receiveShadow`), and prop-socket interfaces so scenes never break if no external `.glb` is needed.

## How It Will Be Tested
- Pure TypeScript unit/node checks (or vitest/tsx check) verifying `characterAnimation.ts`:
  - Mouth openness > `0.2` during spoken words when `characterId === speakerId`, and drops back to resting when silent or non-speaker.
  - Walking interpolates position and swaps left/right leg angles deterministically across frames.
  - Different frames produce non-identical pose transforms (no static pose freeze).
- Visual verification of character emotions and mouth/limb movement on rendered `0.5s` frames.
