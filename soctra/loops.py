from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Callable, Iterable

from soctra.models import SoctraError

MIN_BEATS = 5
MAX_BEATS = 8
MAX_HOOK_WORDS = 10
MAX_SENTENCES_PER_BEAT = 2
DEFAULT_MAX_OPEN_GAP = 2

_SENTENCE_SPLIT_RE = re.compile(r"(?<!\d)[.!?]+(?:\s+|$)")


@dataclass(frozen=True)
class ResearchFact:
    """A verified fact collected during research with explicit provenance."""

    fact_id: str
    claim: str
    source: str


@dataclass(frozen=True)
class LoopBeat:
    """A single script beat (1 beat = 1 scene) forming an open/close curiosity loop."""

    index: int
    text: str
    closes: str | None
    opens: str | None
    reveal_word: str
    fact_id: str | None = None
    tease_text: str | None = None
    scene_type: str | None = None
    title: str | None = None
    badge: str | None = None
    body: tuple[str, ...] = ()
    number: float | int | None = None
    prefix: str | None = None
    suffix: str | None = None
    steps: tuple[str, ...] = ()

    def to_dict(self) -> dict[str, Any]:
        return {
            "index": self.index,
            "text": self.text,
            "closes": self.closes,
            "opens": self.opens,
            "reveal_word": self.reveal_word,
            "fact_id": self.fact_id,
            "tease_text": self.tease_text,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> LoopBeat:
        return cls(
            index=int(data["index"]),
            text=str(data["text"]).strip(),
            closes=str(data["closes"]).strip() if data.get("closes") else None,
            opens=str(data["opens"]).strip() if data.get("opens") else None,
            reveal_word=str(data.get("reveal_word", "")).strip(),
            fact_id=str(data["fact_id"]).strip() if data.get("fact_id") else None,
            tease_text=str(data["tease_text"]).strip() if data.get("tease_text") else None,
        )


@dataclass(frozen=True)
class LoopIssue:
    """Single validation failure on a beat chain."""

    code: str
    beat_index: int | None
    message: str


def _count_sentences(text: str) -> int:
    cleaned = text.strip()
    if not cleaned:
        return 0
    parts = [p.strip() for p in _SENTENCE_SPLIT_RE.split(cleaned) if p.strip()]
    return max(1, len(parts))


def _count_words(text: str) -> int:
    return len([w for w in text.strip().split() if w])


def _normalize_fact_ids(facts: dict[str, ResearchFact] | Iterable[str] | set[str]) -> set[str]:
    if isinstance(facts, dict):
        return {str(k).strip() for k in facts.keys() if str(k).strip()}
    return {str(f).strip() for f in facts if str(f).strip()}


def validate_loops(
    beats: list[LoopBeat],
    facts: dict[str, ResearchFact] | Iterable[str] | set[str],
    *,
    allow_series_teaser: bool = False,
    max_open_gap: int = DEFAULT_MAX_OPEN_GAP,
) -> list[LoopIssue]:
    """Validate structural, timing, honesty, and closure rules on a list of LoopBeats."""
    issues: list[LoopIssue] = []
    fact_ids = _normalize_fact_ids(facts)

    if not beats:
        return [LoopIssue("EMPTY_SCRIPT", None, "Script has no beats (requires 5 to 8 beats).")]

    if len(beats) < MIN_BEATS or len(beats) > MAX_BEATS:
        issues.append(
            LoopIssue(
                "BEAT_COUNT",
                None,
                f"Script has {len(beats)} beats; must contain {MIN_BEATS} to {MAX_BEATS} beats.",
            )
        )

    opened_at: dict[str, int] = {}
    closed_loops: set[str] = set()
    last_pos = len(beats) - 1

    for pos, beat in enumerate(beats):
        label = beat.index if beat.index else (pos + 1)
        words = _count_words(beat.text)
        sentences = _count_sentences(beat.text)

        if words == 0:
            issues.append(LoopIssue("EMPTY_TEXT", label, f"Beat {label} has empty text."))
        if sentences > MAX_SENTENCES_PER_BEAT:
            issues.append(
                LoopIssue(
                    "TOO_MANY_SENTENCES",
                    label,
                    f"Beat {label} has {sentences} sentences (max {MAX_SENTENCES_PER_BEAT} per beat).",
                )
            )

        # Beat 1 (hook) rules
        if pos == 0:
            if words > MAX_HOOK_WORDS:
                issues.append(
                    LoopIssue(
                        "HOOK_TOO_LONG",
                        label,
                        f"Beat 1 (hook) has {words} words; must be {MAX_HOOK_WORDS} words or fewer.",
                    )
                )
            if not beat.opens:
                issues.append(
                    LoopIssue(
                        "HOOK_NO_OPEN",
                        label,
                        "Beat 1 (hook) must open a loop.",
                    )
                )
            if beat.closes:
                issues.append(
                    LoopIssue(
                        "HOOK_CANNOT_CLOSE",
                        label,
                        f"Beat 1 (hook) cannot close an earlier loop ('{beat.closes}').",
                    )
                )

        # Middle beat rules
        elif pos < last_pos:
            if not beat.closes:
                issues.append(
                    LoopIssue(
                        "MIDDLE_NO_CLOSE",
                        label,
                        f"Middle beat {label} must close an earlier open loop.",
                    )
                )
            if not beat.opens:
                issues.append(
                    LoopIssue(
                        "MIDDLE_NO_OPEN",
                        label,
                        f"Middle beat {label} must open a new loop.",
                    )
                )

        # Final beat rules
        else:
            if not beat.closes:
                issues.append(
                    LoopIssue(
                        "FINAL_NO_CLOSE",
                        label,
                        f"Final beat {label} must close the active loop with a payoff.",
                    )
                )
            if beat.opens and not allow_series_teaser:
                issues.append(
                    LoopIssue(
                        "FINAL_OPENS_LOOP",
                        label,
                        f"Final beat {label} opened '{beat.opens}', but series_teaser is off.",
                    )
                )

        # Fact grounding + reveal_word check for answer beats
        if beat.closes:
            if not beat.fact_id:
                issues.append(
                    LoopIssue(
                        "MISSING_FACT_ID",
                        label,
                        f"Answer beat {label} (closes '{beat.closes}') must cite a verified fact_id.",
                    )
                )
            elif beat.fact_id not in fact_ids:
                issues.append(
                    LoopIssue(
                        "UNKNOWN_FACT_ID",
                        label,
                        f"Answer beat {label} cites fact_id '{beat.fact_id}', which is not in the research notes.",
                    )
                )

            if not beat.reveal_word:
                issues.append(
                    LoopIssue(
                        "MISSING_REVEAL_WORD",
                        label,
                        f"Answer beat {label} must specify a reveal_word.",
                    )
                )
            elif beat.reveal_word.lower() not in beat.text.lower():
                issues.append(
                    LoopIssue(
                        "REVEAL_WORD_NOT_IN_TEXT",
                        label,
                        f"Beat {label} reveal_word '{beat.reveal_word}' not found in spoken text.",
                    )
                )

            # Closure order & max delay rule (<= 2 beats)
            if beat.closes not in opened_at:
                issues.append(
                    LoopIssue(
                        "CLOSE_BEFORE_OPEN",
                        label,
                        f"Beat {label} tries to close '{beat.closes}' before it was opened.",
                    )
                )
            elif beat.closes in closed_loops:
                issues.append(
                    LoopIssue(
                        "DOUBLE_CLOSE",
                        label,
                        f"Beat {label} tries to close '{beat.closes}', which was already closed.",
                    )
                )
            else:
                gap = pos - opened_at[beat.closes]
                if gap > max_open_gap:
                    issues.append(
                        LoopIssue(
                            "LOOP_TOO_LATE",
                            label,
                            f"Loop '{beat.closes}' closed {gap} beats after opening at beat {label} (max {max_open_gap}).",
                        )
                    )
                closed_loops.add(beat.closes)

        # Register newly opened loop after processing closes on the same beat
        if beat.opens:
            if beat.opens in opened_at:
                issues.append(
                    LoopIssue(
                        "DUPLICATE_LOOP_ID",
                        label,
                        f"Loop ID '{beat.opens}' opened more than once (beat {label}).",
                    )
                )
            else:
                opened_at[beat.opens] = pos

    # Check any unclosed loops at the end
    for loop_id, open_pos in opened_at.items():
        if loop_id not in closed_loops:
            # With series teaser enabled, only a loop opened on the very last beat may stay open.
            if allow_series_teaser and open_pos == last_pos:
                continue
            issues.append(
                LoopIssue(
                    "UNCLOSED_LOOP",
                    beats[open_pos].index or (open_pos + 1),
                    f"Loop '{loop_id}' opened at beat {open_pos + 1} was never closed.",
                )
            )

    return issues


def generate_loop_script(
    facts: dict[str, ResearchFact],
    builder_fn: Callable[[dict[str, ResearchFact], list[LoopIssue]], list[LoopBeat]],
    *,
    allow_series_teaser: bool = False,
    max_retries: int = 3,
    min_facts: int = 4,
) -> list[LoopBeat]:
    """Generate a fact-grounded loop chain, retrying up to max_retries times with validator feedback."""
    if len(facts) < min_facts:
        raise SoctraError(
            f"Insufficient research facts ({len(facts)} < {min_facts}) to build an honest loop chain without padding."
        )

    last_issues: list[LoopIssue] = []
    for _attempt in range(max(0, max_retries) + 1):
        beats = builder_fn(facts, last_issues)
        last_issues = validate_loops(beats, facts, allow_series_teaser=allow_series_teaser)
        if not last_issues:
            return beats

    summary = "; ".join(f"[{iss.code} @ beat {iss.beat_index}] {iss.message}" for iss in last_issues)
    raise SoctraError(
        f"Loop script failed validation after {max_retries} retries. Stopping for manual input: {summary}"
    )


def format_loop_map(
    beats: list[LoopBeat],
    facts: dict[str, ResearchFact],
) -> str:
    """Format the mandatory Beat/Line/Closes/Opens/Reveal/Fact table for human approval before render."""
    lines = [
        "| Beat | Line | Closes | Opens | Reveal | Source Fact |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    used_facts: list[ResearchFact] = []
    seen_ids: set[str] = set()
    for b in beats:
        fact_col = "—"
        if b.fact_id:
            fact = facts.get(b.fact_id)
            fact_col = f"`{b.fact_id}`"
            if fact and b.fact_id not in seen_ids:
                used_facts.append(fact)
                seen_ids.add(b.fact_id)
        safe_text = b.text.replace("|", "\\|")
        lines.append(
            f"| {b.index} | {safe_text} | {b.closes or 'none'} | {b.opens or 'none'} | `{b.reveal_word or '—'}` | {fact_col} |"
        )

    if used_facts:
        lines.append("")
        lines.append("**Verified Sources:**")
        for f in used_facts:
            lines.append(f"- **{f.fact_id}**: {f.claim} *(Source: {f.source})*")

    return "\n".join(lines)
