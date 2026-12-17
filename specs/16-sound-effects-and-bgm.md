# Spec 16: `sfx` — Sound Effects, Voice Ducking & Background Music (Part A)

## Branch
`feat/motion-sound` → `develop`

## Purpose
Add energetic, cleanly licensed sound design to rendered Remotion videos using **SFX Kit by Wyzowl** (320 CC0 WAV sound effects, 48 kHz 24-bit, with JSON metadata including tags, length, loudness, and sync point), mixed **relative to the voice loudness** so SFX sit clearly 8–12 dB under the voice without disappearing, plus optional verified CC0/royalty-free background music ducked beneath speech.

## Inputs
- **SFX Catalogue**: Cloned from `https://github.com/wyzowl/sfx-kit` into `assets/sfx/` (exact commit hash pinned in `ASSETS.md`).
- **Visual Event Timeline** (`list[SoundEvent]`): Each event has `kind` (`"transition"`, `"element_appear"`, `"number_count"`, `"warning"`, `"reveal"`, `"end_sting"`, `"keystroke"`, `"keyword_pop"`) and `time: float`.
- **Voiceover Audio & Word Timings**: `VoiceResult` (`audio_path`, `words`, `total_duration`).
- **`[audio]` Configuration in `soctra.toml`** (single place to tune loudness and density):
  - `sfx_enabled: bool = true`
  - `sfx_dir: Path = Path("assets/sfx")`
  - `sfx_relative_db: float = -10.0` (target level relative to voice loudness, i.e. 8–12 dB under the voice; adjusts using each sound's mastered loudness metadata against measured voice loudness)
  - `sfx_duck_db: float = -5.0` (extra ducking during active speech words so the voice stays crystal clear)
  - `sfx_density: str = "medium"` (`"low"`, `"medium"`, `"high"`)
  - `bgm_enabled: bool = false` (stays disabled until user explicitly approves a verified BGM source & license)
  - `bgm_path: Path | None = None`
  - `bgm_relative_db: float = -22.0`
  - `bgm_duck_db: float = -6.0`

## Outputs
- `ASSETS.md`: Exact source URL, pinned git commit hash (for Wyzowl SFX Kit), and verified license for every asset (`CC0-1.0`, `ISC`, etc.).
- `soctra/sfx.py`:
  - `SoundEntry`, `SoundEvent`, `SoundCue` dataclasses.
  - `load_sfx_catalogue(sfx_dir: Path) -> list[SoundEntry]`: Reads Wyzowl SFX Kit's JSON metadata (`tags`, `duration`, `loudness`, `sync_point`).
  - `measure_audio_lufs(audio_path: Path) -> float`: Measures voice RMS/LUFS via `ffmpeg` (`ebur128` / PCM RMS fallback) so SFX levels are calculated relative to the actual voice loudness rather than fixed negative attenuation.
  - `plan_sound_cues(events, catalogue, voice_lufs, sfx_relative_db=-10.0, density="medium") -> list[SoundCue]`:
    - Placement rule: `start_time = max(0.0, event.time - entry.sync_point)`.
    - Computes per-cue gain adjustment `gain_db = (voice_lufs + sfx_relative_db) - entry.loudness` (clamped safely) so already-mastered -24..-17 LUFS SFX land accurately 8–12 dB beneath the voice.
    - No-repeat rule: never picks the same sound ID twice in a row.
    - Density & silence rule: throttles micro-pops while keeping transitions/reveals; leaves breathing room.
  - `mix_video_audio(voice_wav, cues, words, output_wav, bgm_path=None, audio_cfg=None) -> Path`:
    - Mixes voice + placed SFX (with voice-interval ducking) + optional ducked BGM into a 48 kHz stereo `.wav`.
- **A/B Verification**:
  - Render the 15–20s test video **twice**: once with SFX enabled and once without SFX (`sfx_enabled=False`) so the user can compare by ear and tune `sfx_relative_db`.
- **BGM License Gate (Mandatory)**:
  - Before downloading any BGM track, search and verify an exact CC0 / commercial-TikTok-safe source and license, show the source URL + license to the user, and wait for approval.

## Error Cases
- `assets/sfx/` missing or empty -> raise `ToolMissingError` with git clone command pinned to the commit in `ASSETS.md`.
- Invalid `sfx_relative_db` (e.g., `> -2.0` dB, risking overpowering the voice) or unknown `sfx_density` -> raise `ConfigError`.
- `bgm_enabled = true` with missing `bgm_path` -> raise `ConfigError`.

## How It Will Be Tested
- **Unit tests (`tests/test_sfx.py`)**:
  - Parses real Wyzowl SFX Kit JSON schema (`tags`, `duration`, `loudness`, `sync_point`).
  - Verifies relative-to-voice gain calculation (`(voice_lufs + sfx_relative_db) - entry.loudness`).
  - Verifies `start_time = max(0.0, event_time - sync_point)` placement, no-repeat rotation, and density throttling.
  - Verifies `[audio]` config validation and `ffmpeg` mix command construction.
- **Live A/B Render**: Generate test video with and without SFX for ear tuning.
