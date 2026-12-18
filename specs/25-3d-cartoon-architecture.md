# Spec 25: 3D Cartoon Mode Architecture & Narrative Director

## Branch
`feat/3d-cartoon-mode` → `develop`

## Purpose
Add a third visual generation mode (**3D Cartoon Mode**, `theme_mode="3d"`) alongside untouched **Style 1** (`paper`, `swiss`, `ember`) and **Style 2** (`style2`). This mode produces continuous, deterministically animated, stylized low-poly 3D cartoon videos at `1080×1920` (9:16) inside Remotion using Three.js, React Three Fiber, and Drei.

## Technical Evaluation & Stack Choice
| Component | Choice | Rationale |
|---|---|---|
| Core 3D Engine | `three` (`^0.169`) + `@types/three` | Industry-standard WebGL scene graph, PBR materials, soft shadow maps, skeletal/hierarchical transforms, GLTF/GLB loading. |
| React Renderer | `@react-three/fiber` (`^8.17`) + `@react-three/drei` (`^9.117`) | Version `8.x` / `9.x` matches `video/`'s installed `react@^18.3.1` cleanly (R3F `9.x` requires React 19). Provides declarative React scene components, `RoundedBox`, `Text3D`/2D helpers, `useGLTF`, lighting/shadow helpers. |
| Remotion Bridge | `@remotion/three` (`^4.0.550`) | Exact match for installed `remotion@4.0.550`. `<ThreeCanvas>` guarantees deterministic Remotion frame synchronization (`useCurrentFrame()` / `useVideoConfig()`), pausing time and running frame-by-frame headless WebGL captures (`--gl=angle` / `--gl=swiftshader` fallback). |
| Assets | Procedural faceted low-poly Three.js + optional `.glb`/`.gltf` via `useGLTF` | Supports both deterministic procedural articulated characters/environments (zero external failures) and custom `.glb` props/characters (e.g., from Blender MCP or licensed CC0 assets staged into `video/public/models/`). |
| Audio & Voice | Existing Kokoro TTS + Wyzowl SFX mix/ducking | Preserved unchanged; spoken `WordTiming[]` drives character mouth visemes, speaker camera priority, and lower-middle TikTok subtitles. |

> **Critical determinism rule:** Every animation inside `video/src/styles/cartoon3d/` MUST be computed purely from `useCurrentFrame()` and `fps` (plus seeded deterministic math). Never rely on accumulated `useFrame((_, delta) => ...)` wall-clock state or unseeded `Math.random()`.

## Data Contract & Director Schema (`Cartoon3DConfig` / `ExplainerProps`)
Extend `SceneSpec` / `ExplainerProps` cleanly without breaking Style 1 or Style 2:

### Top-level `cartoon3d` payload (on `ExplainerProps.cartoon3d`)
- `environment`: `"tech_lab" | "office" | "classroom" | "science_lab" | "nature" | "history_street" | "home_room" | "network_world"`
- `palette`: optional pastel palette preset (`"sunny_pastel" | "mint_lab" | "warm_studio" | "cobalt_tech"`) — defaults automatically from `environment`.
- `characters`: list of consistent `CharacterDef`:
  - `id: string` (unique across the entire video)
  - `name: string`
  - `role: string` (e.g., `"developer"`, `"security_bot"`, `"student"`, `"entrepreneur"`)
  - `body_color: string` (shirt/torso hex)
  - `pants_color: string`
  - `skin_color: string`
  - `hair_color: string`
  - `hair_style: "short" | "spiky" | "bob" | "cap" | "headphones" | "glasses_nerd" | "antenna"`
  - `accessory: "none" | "glasses" | "backpack" | "tie" | "badge" | "headset"`
  - `scale: number` (default `1.0`, range `0.75..1.35`)
- `props`: list of `PropDef` placed in the 3D world:
  - `id: string`
  - `kind: "laptop" | "server" | "virus" | "padlock" | "coin_stack" | "chart_pillar" | "book" | "beaker" | "magnifying_glass" | "rocket" | "mug" | "phone" | "desk" | "whiteboard" | "glb"`
  - `glb_file?: string` (relative to `video/public/` when `kind="glb"`)
  - `position: [number, number, number]`
  - `rotation?: [number, number, number]`
  - `scale?: number`
  - `color?: string`
  - `label?: string` (short crisp 3D sign/tag if needed)

### Per-scene 3D Director beats (`SceneSpec.scene3d`)
Every narrative beat maps onto a continuous timeline in the shared 3D world:
- `camera_shot: "establishing" | "medium" | "closeup" | "two_shot" | "object_closeup" | "reaction"`
- `camera_focus: string` (`character:<id>`, `prop:<id>`, or `[x, y, z]`)
- `camera_motion: "gentle_push" | "pan_left" | "pan_right" | "orbit_subtle" | "static_hold"`
- `speaker_id?: string` (character speaking this beat; drives mouth sync & camera priority)
- `character_states: dict[str, CharacterActionState]`:
  - `position: [number, number, number]`
  - `target_position?: [number, number, number]` (smoothly interpolated walk path across beat)
  - `look_at?: string` (`"camera"`, `character:<id>`, `prop:<id>`, or `[x, y, z]`)
  - `emotion: "happy" | "confused" | "surprised" | "angry" | "fear" | "excited" | "sad" | "curious"`
  - `action: "idle" | "talk" | "walk" | "point" | "hold" | "pickup" | "react" | "type" | "celebrate"`
  - `target_prop_id?: string` (prop to point at, pick up, or carry in hand socket)
- `prop_states?: dict[str, PropState]`:
  - `visible?: boolean`
  - `position?: [number, number, number]`
  - `attached_to?: string` (`character:<id>:right_hand` or `character:<id>:left_hand`)
  - `effect?: "none" | "pulse" | "glow" | "float" | "shake" | "infect" | "unlock" | "grow"`

## Narrative Director Module (`soctra/director_3d.py`)
Responsible for reading script/topic + `ScriptScene`s + Kokoro timings and planning coherent 3D storytelling:
- Selects appropriate `environment` based on topic keywords/category (tech, AI, security/virus, finance/business, science, history, nature, daily life).
- Creates 1–3 consistent original `CharacterDef`s suited to the explanation (never copying copyrighted characters).
- Assigns domain-relevant `PropDef`s and physical interactions (walking to a desk, picking up a virus orb, unlocking a 3D padlock, reacting in surprise) tied to each scene's narration.
- Validates that:
  - Every `speaker_id` and `character_states` key exists in `cartoon3d.characters`.
  - Every `target_prop_id` and `prop_states` key exists in `cartoon3d.props`.
  - No `CharacterDef` changes silhouette/colors across scenes (single global `characters` registry).
  - Any `glb_file` exists locally on disk before staging.

## Video Integration (`soctra/video.py` & `soctra/pipeline.py`)
- Accept `"3d"` in `theme_mode` validation alongside `"paper"`, `"swiss"`, `"ember"`, `"style2"`, `"dark"`, `"light"`.
- Stage any `.glb`/`.gltf` files into `video/public/models_<run_id>/` and clean up after render.
- Auto-invoke `build_cartoon3d_plan(...)` when `theme_mode == "3d"` and explicit `cartoon3d` metadata is omitted, while letting callers pass custom `cartoon3d` plans explicitly.
- Pass `--gl=angle` (or fallback WebGL flags verified on Windows Chromium) automatically when rendering `theme_mode == "3d"`.
- Preserve `0.5s` frame extraction and `verify_rendered_motion` checks.

## Error Cases
- Unknown `environment` or unknown `character_id` / `prop_id` reference in `scene3d` -> raise plain-language `SoctraError`.
- Referenced `.glb` file missing or unreadable -> raise `SoctraError`.
- WebGL context failure in headless Remotion -> raise `SoctraError` with exact Chromium `--gl` flag diagnostic, never silent black frames.

## How It Will Be Tested
1. Unit tests (`tests/test_director_3d.py`):
   - Topic-to-environment selection across domains (`tech_lab`, `office`, `science_lab`, `history_street`, `nature`, `classroom`, `home_room`).
   - Validation rejects unknown character IDs, unknown prop IDs, invalid emotions/actions, and missing `.glb` files.
   - Character consistency invariant enforced (single character registry across all beats).
2. TypeScript check (`npx tsc --noEmit` in `video/`) and Remotion studio/render test rendering real `1080×1920` WebGL frames (with non-blank pixel variance verification across `0.5s` intervals).
