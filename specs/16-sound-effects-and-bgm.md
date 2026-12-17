# Spec 16: `sfx` — Sound Effects, Voice Ducking & Background Music (Part A)

## Branch
`feat/motion-sound` → `develop`

## Purpose
Add energetic, cleanly licensed sound design to rendered Remotion videos using **SFX Kit by Wyzowl** (320 CC0 WAV sound effects, 48 kHz 24-bit, with JSON metadata including tags, length, loudness, and sync point), plus optional very quiet CC0/royalty-free background music ducked cleanly beneath the Kokoro voiceover.

## Inputs
- **SFX Catalogue**: Cloned/downloaded from `https://github.com/wyzowl/sfx-kit` into `assets/sfx/` (after spec approval), recorded in `ASSETS.md`.
- **Visual Event Timeline** (`list[SoundEvent]`): Each event has:
  - `kind: str` (`"transition"`, `"element_appear"`, `"number_count"`, `"warning"`, `"reveal"`, `"end_sting"`, `"keystroke"`, `"keyword_pop"`)
  - `time: float` (exact moment in seconds when the visual event lands on screen)
- **Voiceover Audio & Word Timings**: `VoiceResult` (`audio_path`, `words`, `total_duration`) so SFX and BGM can duck while speech is active.
- **`[audio]` Configuration in `soctra.toml`** (and mirrored defaults in theme/config):
  - `sfx_enabled: bool = true`
  - `sfx_dir: Path = Path("assets/sfx")`
  - `sfx_gain_db: float = -14.0` (kept well below voice)
  - `sfx_duck_db: float = -6.0` (additional attenuation when voice is speaking)
  - `sfx_density: str = "medium"` (`"low"`, `"medium"`, `"high"` — sets minimum spacing between non-transition micro-sounds so silence is preserved)
  - `bgm_enabled: bool = false` (enabled only after user explicitly approves a verified BGM source & license)
  - `bgm_path: Path | None = None`
  - `bgm_gain_db: float = -26.0`
  - `bgm_duck_db: float = -6.0`

## Outputs
- `ASSETS.md`: Source URL, commit/version, and exact license (CC0 for Wyzowl SFX Kit; verified CC0/royalty-free entry for any approved BGM; MIT for icon sets) for every downloaded asset.
- `soctra/sfx.py`:
  - `SoundEntry(id: str, path: Path, category: str, tags: list[str], duration: float, loudness: float, sync_point: float)`
  - `SoundCue(entry: SoundEntry, start_time: float, event_time: float, kind: str, gain_db: float)`
  - `load_sfx_catalogue(sfx_dir: Path) -> list[SoundEntry]`: Parses Wyzowl SFX Kit's JSON records & catalogue guide.
  - `plan_sound_cues(events: list[SoundEvent], catalogue: list[SoundEntry], density: str = "medium", base_gain_db: float = -14.0) -> list[SoundCue]`:
    - Maps event kinds to matching SFX categories/tags (`transition` → whoosh/swipe, `element_appear` → pop/tick, `number_count`/`keyword_pop` → soft hit/ding, `warning` → alert/warning, `reveal` → reveal/riser, `end_sting` → logo sting/celebration).
    - **Sync-point placement rule**: `start_time = max(0.0, event.time - entry.sync_point)` so the crack/hit lands *exactly* on the visual moment.
    - **No-repeat rule**: Never picks the same sound `id` twice in a row (rotates across variants).
    - **Density & silence rule**: Throttles dense micro-events (`element_appear`, `keyword_pop`) based on `sfx_density` so silence breathes and sounds don't crowd each other.
  - `mix_video_audio(voice_wav: Path, cues: list[SoundCue], words: list[WordTiming], output_wav: Path, bgm_path: Path | None = None, audio_cfg: AudioConfig | None = None) -> Path`:
    - Builds an `ffmpeg` filtergraph (or clean PCM mixer + `ffmpeg` / `sidechaincompress` ducking against speech intervals from `words` + `voice_wav`) that mixes voice (0 dB), ducked SFX, and optional ducked BGM into a single stereo 48 kHz `.wav` fed into Remotion/final mux so voice stays crisp and dominant.
- **BGM License Gate (Mandatory)**:
  - Before downloading any BGM track, search and verify an exact CC0 / commercial-TikTok-safe source and license (never TikTok/YouTube/commercial tracks; never StoryCut unless license is directly verified), present the source URL + license to the user, and wait for approval.

## Error Cases
- `assets/sfx/` missing or empty -> raise `ToolMissingError` with setup command to fetch Wyzowl SFX Kit.
- Malformed SFX JSON record -> raise `ConfigError` / `SoctraError` naming the bad record, or skip with clear validation failure during catalogue tests.
- Invalid `[audio]` gain (`> 0.0` dB for SFX/BGM, which would overpower voice) or invalid `sfx_density` -> raise `ConfigError`.
- `bgm_enabled = true` with missing `bgm_path` -> raise `ConfigError`.

## How It Will Be Tested
- **Unit tests (`tests/test_sfx.py`)**:
  - Loads sample Wyzowl JSON records (`tags`, `duration`, `loudness`, `sync_point`) into `SoundEntry` objects.
  - Verifies `start_time = max(0.0, event_time - sync_point)` exact placement math.
  - Verifies consecutive events never pick the same sound ID twice in a row.
  - Verifies `sfx_density` throttles micro-pops while keeping transitions/reveals.
  - Verifies `[audio]` config validation rejects positive SFX/BGM gains and unknown densities.
  - Verifies `mix_video_audio` builds valid `ffmpeg` mixing/ducking args and cleans up temp files.
- **Live check**: Inspect the actual `assets/sfx/` guide and JSON records after download, then verify in the rendered 15–20s test video that whooshes land on scene cuts, pops land on elements, and Kokoro voice stays completely clear.
