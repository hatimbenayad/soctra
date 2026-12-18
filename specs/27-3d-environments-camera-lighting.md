# Spec 27: Continuous 3D Miniature Environments, Props, Camera, Lighting & Subtitles

## Branch
`feat/3d-cartoon-mode` → `develop`

## Purpose
Specify the miniature 3D world environments, interactive 3D objects/props, cinematography & camera choreography, warm pastel lighting rig, and TikTok-style lower-middle subtitles for `theme_mode="3d"`.

## Modular Components (`video/src/styles/cartoon3d/`)
- `environments.tsx` — Coherent miniature diorama worlds (`tech_lab`, `office`, `classroom`, `science_lab`, `nature`, `history_street`, `home_room`, `network_world`), never empty voids.
- `Props3D.tsx` — Interactive stylized low-poly 3D object library (`laptop`, `server`, `virus`, `padlock`, `coin_stack`, `chart_pillar`, `book`, `beaker`, `magnifying_glass`, `rocket`, `mug`, `phone`, `desk`, `whiteboard`) + `useGLTF` `.glb` model support + live interaction effects (`pulse`, `glow`, `float`, `shake`, `infect`, `unlock`, `grow`) + hand-socket attachment (`pickup` / `hold`).
- `CartoonCamera.tsx` — Vertical 9:16 cinematography solver supporting all 6 preferred shot types and 5 gentle camera motions, smoothly interpolating between beats in a single continuous 3D world.
- `LightingRig.tsx` — Warm pastel key/fill/rim lighting, soft shadows, stylized sky dome / ambient dust motes, subtle ground contact shadows.
- `CartoonSubtitles.tsx` — Bold white TikTok-style captions with crisp dark outline/drop-shadow in the lower-middle safe zone (`y: 1200..1460`, clear of bottom 20% and right 14% TikTok UI buttons), synced word-by-word with keyword highlight pop.
- `Cartoon3DVideo.tsx` — Root `<ThreeCanvas>` composition synchronizing the continuous 3D world, Kokoro audio, scene cuts/camera dolly, and subtitle overlay.

## Continuous Miniature 3D Environments (Zero Empty Backgrounds)
Every environment builds an enclosed or richly framed miniature diorama (approx `14 × 14` world units floor + mid-ground + sky/wall backdrop) tailored to the story topic:
1. `tech_lab`: pastel cream/mint walls, angled dual-pane studio window, tiled floor rug, modular curved tech desk, glowing server rack wall unit, floating hologram ring, potted low-poly plant, wall pegboard.
2. `network_world`: rounded hexagonal cyber tiles on soft pastel slate ground, floating data node pedestals, glowing connection tubes curving between servers, stylized cloud clusters overhead.
3. `office`: warm wood/pastel floor, corner glass-frame windows with stylized cityscape silhouettes outside, L-desk, bookshelf, corkboard, potted ficus, warm floor lamp.
4. `science_lab`: checkered pastel lab floor, curved reagent benches, glassware shelves, glowing wall monitor, overhead fume hood silhouette.
5. `classroom`: warm oak floor, wide green chalkboard with chalk ledge, student desks, wall clock, globe/bookshelf.
6. `nature`: terraced stylized low-poly grass island, winding cobblestone path, rounded cluster trees, chunky white clouds drifting slowly in sky, distant pastel hills.
7. `history_street`: warm cobblestone plaza, rounded stylized arched storefronts/stone facades, glowing vintage streetlamps, market awning.
8. `home_room`: cozy pastel rug, sofa/desk, framed wall art, window casting warm afternoon beam, shelf props.

## Interactive Objects & World-to-Hand Attachment
- Props compute world transforms cleanly from static `prop.position` OR dynamically from `propState`:
  - If `propState.attached_to = "character:<id>:right_hand"`, the prop computes its frame position directly from the character's animated right-hand world offset (`pickup` transitions smoothly from surface position to hand height during `t = 0.2..0.4` of the beat!).
  - `virus`: chunky faceted purple/red icosahedron with rounded spikes + orbiting mini-spores + `"infect"` pulse/tint wave when hitting a computer/server.
  - `padlock`: rounded metallic-matte shackle + lock body; `"unlock"` lifts and rotates shackle open by `35deg` with green chime color shift.
  - `chart_pillar`: 3 animated rising bars that grow deterministically upward with the beat (`effect="grow"`).
  - `glb`: renders staged `.glb` via `useGLTF` with automatic bounding-box normalization to match toy-like scale.

## Vertical 9:16 Camera & Cinematography (`CartoonCamera.tsx`)
Framing calibrated for vertical **1080 × 1920** (`fov: 38` for pleasing miniature/telephoto cartoon compression without wide-angle distortion):
- Shot presets compute camera `(pos, target)` dynamically around `camera_focus` (resolving live character position or prop position so walking characters stay tracked!):
  - `establishing`: elevated wide diorama overview (`distance ~7.5`, `y ~3.8`), slow gentle arc/push-in.
  - `medium`: waist-to-head framing (`distance ~4.0`, `y ~1.35`, vertical frame center leaves upper headroom + lower subtitle space clear).
  - `closeup`: head-and-shoulders expressive shot (`distance ~2.3`, `y ~1.52`), prioritizing current `speaker_id` face/mouth/eyebrows.
  - `two_shot`: dynamically frames midpoint between 2 characters (`distance ~4.6`, angled `18deg`) so speaker and reacting listener are both cleanly inside the `868px` central safe width.
  - `object_closeup`: tight hero angle (`distance ~2.2`) on target prop (`virus`, `laptop`, `padlock`, etc.) with shallow ambient spotlight emphasis.
  - `reaction`: brisk smooth cut/swing onto reacting character (`distance ~2.7`).
- Transition smoothing: blends seamlessly over `0.45s` (`13 frames` at 30fps) at beat boundaries using smoothstep/damped cubic interpolation (or intentional crisp cut when switching across distant `closeup`/`reaction` beats).
- Subtle continuous motion (`gentle_push` zoom `~0.25` units, `orbit_subtle` `±4deg` drift) guarantees no static frame ever lasts longer than `1.5s`.

## Soft Pastel Lighting & Toy-Like Materials
- `<color attach="background" args={[skyColor]} />` + soft `<fog attach="fog" args={[skyColor, 12, 28]} />` blending horizon cleanly.
- **HemisphereLight** (`intensity: 0.95`, warm cream sky `#FFF8EE`, soft lavender-grey bounce `#D6D8EA`).
- **Warm Key DirectionalLight** (`intensity: 1.45`, `#FFEEDB`, positioned `[5, 8, 6]`, `castShadow`, `shadow-mapSize={[1024, 1024]}`, `shadow-bias={-0.0005}`, `shadow-radius={4}`).
- **Cool Rim / Back DirectionalLight** (`intensity: 0.55`, `#B8D8FF`, positioned `[-5, 4, -5]`) to separate chunky silhouettes cleanly from the background.
- Ground shadow receiver (`receiveShadow` on floor + soft translucent shadow discs beneath characters/props for crisp grounding even under fast headless WebGL drivers).

## TikTok-Style 3D Subtitles (`CartoonSubtitles.tsx`)
- Positioned in lower-middle safe area (`bottom: 390px`, `left: 64px`, `right: 150px` — completely clear of TikTok right action bar and bottom 20% caption/avatar overlay).
- Large bold white (`#FFFFFF`, `Space Grotesk` / `Inter` weight `900`, `64px`) with thick crisp black outline + layered drop shadow (`-webkit-text-stroke` + multi-angle `textShadow`), zero opaque box clutter.
- Shows short 3–5 word phrase chunks synced to Kokoro `words` timings, scaling (`1.12x`) + tinting (`#FFD93D` warm cartoon yellow / accent) on active keyword/reveal words.

## Preserved Audio & Motion Verification
- Uses `soctra.sfx` relative-to-voice cue mix + voiceover ducking cleanly over `<Audio src={staticFile(audioFile)} />`.
- Runs existing `extract_interval_frames` + `verify_rendered_motion` (`0.5s` frame diff check) to prove rendered output is continuously animated rather than static frames.

## How It Will Be Tested
1. Unit tests (`tests/test_video_3d_cartoon.py`):
   - `theme_mode="3d"` validates `cartoon3d` director config cleanly in `render_video` and `build_video_from_script`.
   - Stages mock `.glb` asset cleanly into `video/public/` and cleans up temporary staged files on completion.
2. Live `1080×1920` Chromium WebGL render test (`output/3d_cartoon_preview/preview_3d.mp4`, ~12–18 seconds covering a multi-character, object-pickup, dialogue-synced mini story):
   - Extract `0.5s` frames (`ffmpeg`) and inspect them visually for geometry quality, toy proportions, lighting, camera framing, character mouth/gesture motion, and TikTok safe-zone subtitles.
   - Verify `python -m pytest -q` and `npx tsc --noEmit` both pass cleanly.
