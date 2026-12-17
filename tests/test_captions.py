from soctra.captions import classify_caption_keywords
from soctra.models import WordTiming


def test_classify_caption_keywords_caps_highlights_and_ignores_stopwords() -> None:
    sentence = "The AI agent hits a paywall on the web unless you run 30 local Python tools".split()
    words = [WordTiming(w, i * 0.3, (i + 1) * 0.3) for i, w in enumerate(sentence)]

    tagged = classify_caption_keywords(words, chunk_size=5, max_highlights_per_chunk=2)
    assert len(tagged) == len(words)

    for i in range(0, len(tagged), 5):
        chunk = tagged[i : i + 5]
        highlighted = [cw for cw in chunk if cw.is_keyword]
        assert 0 < len(highlighted) <= 2
        for cw in highlighted:
            assert cw.word.lower() not in {"the", "a", "on", "you"}

    # Number '30' and 'Python' / 'AI' / 'paywall' must be highlighted
    by_word = {cw.word: cw.is_keyword for cw in tagged}
    assert by_word["30"] is True
    assert by_word["The"] is False
    assert by_word["a"] is False
    assert by_word["the"] is False


def test_classify_caption_keywords_empty() -> None:
    assert classify_caption_keywords([]) == []
