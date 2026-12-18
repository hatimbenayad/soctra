# Spec 23: Loop-to-Scene Mapping, Visual Tease/Reveal, Pause & Sound Cues

## Purpose
Synchronize visual scenes, tease/reveal animations, `0.2–0.3s` voice pauses, keyword highlights, and Wyzowl SFX cues directly to the beat chain produced by `soctra.loops`—without altering the existing Paper & Ink theme or Kokoro voice quality.

## 1 Beat = 1 Scene Mapping
- Each `LoopBeat` maps 1-to-1 to one `SceneSpec` / `ScriptScene`.
- Scene cuts occur strictly at beat boundaries (`seg.start` .. `seg.end`), right when one loop closes (`closes`) and the next loop opens (`opens`).
- Existing Paper & Ink layout rules (`THEME.safeBox` `x: 64..932`, `y: 140..1310`, `< 1.5s` motion change check, opt-in icons) remain fully enforced.

## Timing & `0.2–0.3s` Answer Pause (`soctra/voice.py` & `soctra/pipeline.py`)
- When assembling beat audio for a loop-driven script:
  - Add a clean **`0.25s` silence gap** (`[loops].pause_ms = 250`, configurable within `200..300 ms`) between a beat that **opens** a loop and the beat that **closes** it (i.e. right before the answer beat begins speaking), OR before the `reveal_word` phrase when needed!
  - Implementation: keep Kokoro voice synthesis unchanged per beat (`synthesize_segment`), append/prepend `250 ms` of digital silence (`0` samples at `24 kHz`) between beat WAVs when constructing the combined timeline, and adjust `words` / `segments` timestamps accurately so word highlights and scene boundaries remain sample-accurate!
- Compute `revealTime` for each beat directly from Kokoro/Whisper `WordTiming` (`start` timestamp of the first word matching `beat.reveal_word`, defaulting cleanly to beat midpoint if an exact token variation occurs).

## Visual Tease & Reveal (`video/src/`)
Add optional loop metadata to `SceneSpec` (`video/src/types.ts` & `soctra/video.py`):
```ts
opensLoop?: string;
closesLoop?: string;
revealWord?: string;
revealTime?: number; // absolute seconds when answer keyword lands
loopTease?: string;  // covered/blurred tease pill shown while open
```
1. **Visual Tease (when `opensLoop` is active on a scene)**:
   - Show a compact covered/masked tease pill near the bottom of the safe area above the support line (e.g. blurred/masked box with `?` or `tease_text` like `LOCKED` / `COST?` / `CATCH?` using a gentle `blur(6px)` or striped Paper cover pill that pulses subtly in the last `0.8s` of the beat).
2. **Visual Reveal (when `closesLoop` is set on a scene)**:
   - At local frame corresponding to `revealTime` (`revealFrame = Math.round((revealTime - scene.start) * fps)`):
     - Trigger a crisp **mask wipe or scale-pop** on the scene's hero keyword / uncovered number / revealed badge (`Highlight` sweep + scale overshoot `1.0 -> 1.08 -> 1.0`), replacing any covered placeholder cleanly.
- Scenes without loop fields continue rendering identically (100% backward compatible).

## Sound Cues (`soctra/motion_check.py` & `soctra/sfx.py`)
- Extend `validate_motion_rules` / SFX cue emission for loop beats:
  - **`loop_open`** (maps to a short Wyzowl `riser` or crisp `ui click` / `tick`): placed at `scene.end - 0.55` when `scene.opens_loop` is set (synced cleanly via `event_time - sync.at`).
  - **`loop_reveal`** (maps to a soft Wyzowl `hit` or `pop`): placed at `reveal_time` (`word.start` of `reveal_word`) when `scene.closes_loop` is set (synced cleanly via `reveal_time - sync.at`).
- Uses existing relative-to-voice loudness (`[audio].sfx_relative_db`) and speech ducking untouched.

## Captions (`soctra/captions.py`)
- Accept optional `forced_keywords: set[str]` (populated with all non-empty `beat.reveal_word` tokens from the script).
- Every occurrence matching `reveal_word` receives `is_keyword = True` so `WordCaptions.tsx` always pops the loop's payoff word with highlight color + scale bump.

## Tests
- `tests/test_loops.py` & `tests/test_captions.py` & `tests/test_motion_check.py`:
  - `classify_caption_keywords(..., forced_keywords={"free"})` always highlights `"free"`.
  - Loop scene mapping passes `opensLoop`, `closesLoop`, `revealWord`, `revealTime`, and `loopTease` into `props.json` and emits `loop_open` + `loop_reveal` SFX events.
  - Pause assembly adds exact `0.25s` gap cleanly between loop-open and answer beats without breaking word timestamps.
  - `npx tsc --noEmit` in `video/` passes cleanly.
