from __future__ import annotations

import pytest

from soctra.loops import (
    LoopBeat,
    LoopIssue,
    ResearchFact,
    format_loop_map,
    generate_loop_script,
    validate_loops,
)
from soctra.models import SoctraError


def _sample_facts() -> dict[str, ResearchFact]:
    return {
        "F1": ResearchFact("F1", "No paid API is required when running locally.", "README.md"),
        "F2": ResearchFact("F2", "Browser sessions run in a dedicated Chrome profile.", "specs/12-research-browser.md"),
        "F3": ResearchFact("F3", "Daily budget limits prevent bursts and account bans.", "soctra.toml"),
        "F4": ResearchFact("F4", "Human approval stops any auto-post mistakes.", "specs/14-publish-tiktok.md"),
        "F5": ResearchFact("F5", "Everything stays 100% local and free to operate.", "README.md"),
    }


def _valid_6_beats() -> list[LoopBeat]:
    return [
        LoopBeat(1, "Your AI agent is basically blind.", None, "L1", "blind"),
        LoopBeat(2, "It hits paywalls everywhere on the web.", "L1", "L2", "paywalls", fact_id="F1"),
        LoopBeat(3, "Wait—there is a free local fix.", "L2", "L3", "free", fact_id="F1"),
        LoopBeat(4, "It drives your own browser profile cleanly.", "L3", "L4", "browser", fact_id="F2"),
        LoopBeat(5, "Only daily caps stop you from getting flagged.", "L4", "L5", "flagged", fact_id="F3"),
        LoopBeat(6, "Local, verified, and zero API fees.", "L5", None, "zero", fact_id="F5"),
    ]


def test_valid_6_beat_loop_chain_and_map() -> None:
    facts = _sample_facts()
    beats = _valid_6_beats()
    assert validate_loops(beats, facts) == []
    table = format_loop_map(beats, facts)
    assert "| Beat | Line | Closes | Opens | Reveal | Source Fact |" in table
    assert "`F1`" in table


def test_valid_2_beat_delay_and_series_teaser() -> None:
    facts = _sample_facts()
    # Beat 1 opens L1, Beat 2 opens L2 while bridging/closing? Wait: Beat 2 closes L1 and opens L2;
    # let's test an explicit 2-beat gap: Beat 2 opens L2, Beat 3 opens L3 (closes L1? Wait - Beat 1 opens L1, Beat 2 closes L1 & opens L2,
    # Beat 3 opens L3 & wait... if Beat 3 closes L1 opened at Beat 1, gap is 2!).
    beats = [
        LoopBeat(1, "This local tool reads Reels free.", None, "L1", "free"),
        LoopBeat(2, "No cloud box can touch Instagram safely.", None, "L2", "cloud", fact_id="F1"),
        LoopBeat(3, "So everything stays on your laptop.", "L1", "L3", "laptop", fact_id="F1"),
        LoopBeat(4, "Even the browser runs locally.", "L2", "L4", "locally", fact_id="F2"),
        LoopBeat(5, "Next episode covers auto-publishing limits.", "L3", "L5", "limits", fact_id="F3"),
    ]
    # Beat 2 lacks `closes` so let's verify exact rule behavior, whereas closing L2 on Beat 4 has gap=2!
    issues = validate_loops(beats, facts, allow_series_teaser=True)
    codes = {i.code for i in issues}
    assert "LOOP_TOO_LATE" not in codes  # gap=2 for L1 (1->3) and L2 (2->4) is allowed!
    assert "UNCLOSED_LOOP" in codes  # L4 wasn't closed before end


def test_hook_rules_fail_on_missing_open_or_over_10_words() -> None:
    facts = _sample_facts()
    beats = _valid_6_beats()
    beats[0] = LoopBeat(1, "One two three four five six seven eight nine ten eleven.", None, None, "eleven")
    codes = {i.code for i in validate_loops(beats, facts)}
    assert "HOOK_TOO_LONG" in codes
    assert "HOOK_NO_OPEN" in codes


def test_middle_beat_must_close_and_open() -> None:
    facts = _sample_facts()
    beats = _valid_6_beats()
    beats[2] = LoopBeat(3, "Just answering with no next question.", "L2", None, "answering", fact_id="F1")
    codes = {i.code for i in validate_loops(beats, facts)}
    assert "MIDDLE_NO_OPEN" in codes

    beats2 = _valid_6_beats()
    beats2[2] = LoopBeat(3, "Just opening without closing anything.", None, "L99", "opening", fact_id="F1")
    codes2 = {i.code for i in validate_loops(beats2, facts)}
    assert "MIDDLE_NO_CLOSE" in codes2
    assert "UNCLOSED_LOOP" in codes2


def test_loop_delay_over_2_beats_fails() -> None:
    facts = _sample_facts()
    beats = [
        LoopBeat(1, "Your agent is blind today.", None, "L1", "blind"),
        LoopBeat(2, "Paywalls block most websites.", None, "L2", "Paywalls", fact_id="F1"),
        LoopBeat(3, "Cloud scripts get banned fast.", "L2", "L3", "banned", fact_id="F2"),
        LoopBeat(4, "Daily caps keep things safe.", "L3", "L4", "safe", fact_id="F3"),
        LoopBeat(5, "Local tools fix blindness completely.", "L1", None, "Local", fact_id="F5"),  # gap = 4 > 2!
    ]
    codes = {i.code for i in validate_loops(beats, facts)}
    assert "LOOP_TOO_LATE" in codes


def test_missing_or_unknown_fact_id_fails() -> None:
    facts = _sample_facts()
    beats = _valid_6_beats()
    beats[1] = LoopBeat(2, "It hits paywalls everywhere.", "L1", "L2", "paywalls", fact_id=None)
    beats[2] = LoopBeat(3, "There is a free local fix.", "L2", "L3", "free", fact_id="F999")
    codes = {i.code for i in validate_loops(beats, facts)}
    assert "MISSING_FACT_ID" in codes
    assert "UNKNOWN_FACT_ID" in codes


def test_final_beat_opening_loop_fails_unless_series_teaser() -> None:
    facts = _sample_facts()
    beats = _valid_6_beats()
    beats[-1] = LoopBeat(6, "Zero API fees, and next part drops tomorrow.", "L5", "L6", "Zero", fact_id="F5")
    codes_strict = {i.code for i in validate_loops(beats, facts, allow_series_teaser=False)}
    assert "FINAL_OPENS_LOOP" in codes_strict
    assert "UNCLOSED_LOOP" in codes_strict

    assert validate_loops(beats, facts, allow_series_teaser=True) == []


def test_beat_over_two_sentences_fails() -> None:
    facts = _sample_facts()
    beats = _valid_6_beats()
    beats[2] = LoopBeat(3, "One sentence. Two sentences! Three sentences free?", "L2", "L3", "free", fact_id="F1")
    codes = {i.code for i in validate_loops(beats, facts)}
    assert "TOO_MANY_SENTENCES" in codes


def test_generate_loop_script_retries_up_to_3_and_stops() -> None:
    facts = _sample_facts()
    attempts = 0

    def recovering_builder(f, issues):
        nonlocal attempts
        attempts += 1
        if attempts < 3:
            bad = _valid_6_beats()
            bad[0] = LoopBeat(1, "Too many words in this hook line to pass validator checks.", None, "L1", "hook")
            return bad
        return _valid_6_beats()

    res = generate_loop_script(facts, recovering_builder, max_retries=3)
    assert len(res) == 6
    assert attempts == 3

    def always_bad(f, issues):
        bad = _valid_6_beats()
        bad[-1] = LoopBeat(6, "Opens forbidden loop.", "L5", "L6", "Opens", fact_id="F5")
        return bad

    with pytest.raises(SoctraError, match="after 3 retries"):
        generate_loop_script(facts, always_bad, max_retries=3)

    with pytest.raises(SoctraError, match="Insufficient research facts"):
        generate_loop_script({"F1": facts["F1"]}, recovering_builder)


def test_loop_scene_mapping_captions_and_pause_sfx() -> None:
    from soctra.captions import classify_caption_keywords
    from soctra.models import WordTiming
    from soctra.pipeline import beats_to_script_scenes

    beats = _valid_6_beats()
    scenes = beats_to_script_scenes(beats, pause_ms=250)
    assert len(scenes) == 6
    assert scenes[0].pause_ms_before == 0
    assert scenes[0].opens_loop == "L1"
    assert scenes[1].pause_ms_before == 250
    assert scenes[1].closes_loop == "L1"
    assert scenes[1].reveal_word == "paywalls"

    # forced_keywords ensures reveal_word highlights even if short or common
    words = [
        WordTiming("there", 0.0, 0.2),
        WordTiming("is", 0.2, 0.3),
        WordTiming("a", 0.3, 0.4),
        WordTiming("free", 0.4, 0.7),
        WordTiming("fix", 0.7, 1.0),
    ]
    capped = classify_caption_keywords(words, forced_keywords={"free"})
    by_word = {w.word: w.is_keyword for w in capped}
    assert by_word["free"] is True
