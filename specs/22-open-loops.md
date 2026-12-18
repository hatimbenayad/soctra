# Spec 22: Honest Open-and-Close Loop Scripting & Validator (`soctra.loops`)

## Purpose
Structure every short video script as a tight chain of **open and close curiosity loops** grounded strictly in verifiable research facts—so viewers stay through the payoff without clickbait, invented stories, or exaggerated claims.

## Hard Honesty Rules
1. Every loop MUST derive from real, verifiable facts collected during research (`F1`, `F2`, ... from Soctra transcripts, GitHub READMEs, official sites, or visible numbers).
2. Every beat that answers a loop (`closes != None`) MUST cite a valid `fact_id` present in the video's research facts dictionary.
3. Never invent personal anecdotes, events, quotes, statistics, or results.
4. Every opened loop MUST pay off honestly (no undelivered clickbait). Never exaggerate numbers or claims.
5. If collected facts cannot sustain 5–8 truthful beats, stop and report insufficient material rather than padding.

## Beat Data Shape & Config
```python
@dataclass(frozen=True)
class ResearchFact:
    fact_id: str      # e.g. "F1"
    claim: str        # verified factual statement
    source: str       # exact URL, file, or transcript timestamp reference

@dataclass(frozen=True)
class LoopBeat:
    index: int                # 1-based beat index
    text: str                 # 1-2 short spoken sentences (~3-5s)
    closes: str | None        # Loop ID closed by this beat (None only on Beat 1)
    opens: str | None         # Loop ID opened by this beat (None on last beat unless series teaser)
    reveal_word: str          # Key word highlighted in captions and synced for reveal SFX
    fact_id: str | None = None # Required when closes is set; must exist in ResearchFact set
    tease_text: str | None = None # Optional masked tease hint shown before next answer
```
- Config option in `soctra.toml` under `[loops]` (default `series_teaser = false`, `pause_ms = 250`, `max_open_gap = 2`):
  - Only when `series_teaser = true` AND a planned follow-up episode is recorded may the final beat leave one loop open (`opens != None`).

## Script Structural Rules
- **Beat count**: `5` to `8` beats total (targeting `20` to `40` seconds runtime).
- **Beat length**: At most `2` sentences per beat.
- **Beat 1 (hook)**: Must open the first loop (`opens != None`), have `closes is None`, and be **10 words or fewer** (`len(words) <= 10`). No polite intros.
- **Middle beats (`2 .. N-1`)**: Every middle beat MUST both `closes` an earlier open loop AND `opens` a new loop, referencing a valid `fact_id`.
- **Last beat (`N`)**: Must `closes` the remaining open loop(s) with a valid `fact_id` and real payoff; MUST NOT open a new loop (`opens is None`, unless `allow_series_teaser=True`).
- **Delay rule**: By default a loop closes in the very next beat (`close_index - open_index == 1`), and NEVER later than **2 beats** after opening (`close_index - open_index <= 2`).
- **Reveal word**: Every answer beat (`closes != None`) must specify a non-empty `reveal_word` appearing (case-insensitively) in `beat.text`.

## Validator API (`soctra/loops.py`)
```python
@dataclass(frozen=True)
class LoopIssue:
    code: str
    beat_index: int | None
    message: str

def validate_loops(
    beats: list[LoopBeat],
    facts: dict[str, ResearchFact] | set[str],
    *,
    allow_series_teaser: bool = False,
) -> list[LoopIssue]: ...
```
Fails (returns non-empty `list[LoopIssue]`) when ANY of these hold:
1. Beat count `< 5` or `> 8`.
2. Beat 1 has `opens is None`, `closes is not None`, or `> 10` words.
3. Any middle beat is missing `closes` or missing `opens`.
4. Any loop closes before opening, closes an unknown loop ID, or closes `> 2` beats after it opened.
5. Any opened loop remains unclosed at the end (unless `allow_series_teaser=True`).
6. Any answer beat (`closes != None`) lacks `fact_id` or cites a `fact_id` missing from `facts`.
7. Final beat has `opens != None` (when `allow_series_teaser=False`).
8. Any beat contains `> 2` sentences.
9. Any answer beat lacks `reveal_word` or `reveal_word` does not occur in `beat.text`.

## Writer & Retry Loop (`soctra/loop_writer.py` or `soctra/loops.py`)
- `generate_loop_script(facts, builder_fn, *, allow_series_teaser=False, max_retries=3) -> list[LoopBeat]`:
  - Calls `builder_fn(facts, prior_issues)` and validates with `validate_loops`.
  - Feeds `list[LoopIssue]` back into `builder_fn` up to **3 retry attempts** (`4` total attempts max).
  - If validation still fails or fewer than 4 distinct verifiable facts exist, raises `SoctraError` explaining the exact failed checks / missing facts so the workflow stops cleanly and informs the user.
- `format_loop_map(beats: list[LoopBeat], facts: dict[str, ResearchFact]) -> str`:
  - Renders the mandatory approval table (`Beat | Line | Closes | Opens | Reveal | Source Fact`) before any Kokoro synthesis or Remotion render.

## Approval & First Test Gate
- **Pre-render Approval Gate**: Present the Loop Map + full script + source facts and wait for user approval before synthesizing voice or rendering video.
- **First Test**: Produce loop scripts and Loop Maps for **3 real topics** from research, wait for the user to choose 1, then render a `20–30s` Paper & Ink video and deliver an honest critique of where the loops work vs feel forced.

## Tests (`tests/test_loops.py`)
- Passing test on valid 5–8 beat chains (including intentional 2-beat build-up and `allow_series_teaser=True`).
- Failing tests covering every single validator rule:
  - Beat 1 missing `opens`, or `> 10` words
  - Middle beat missing `closes` or `opens`
  - Loop closed `> 2` beats after opening
  - Unclosed loop at end (with `allow_series_teaser=False`)
  - Missing `fact_id` or unknown `fact_id` not in research notes
  - Final beat opening a new loop
  - Beat with `> 2` sentences
- Retry loop test verifying recovery within 3 retries and stop-and-report error after 3 failed retries.
