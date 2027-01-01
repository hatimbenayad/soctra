from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from soctra.models import WordTiming

_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "the",
        "is",
        "are",
        "was",
        "were",
        "be",
        "been",
        "being",
        "am",
        "to",
        "of",
        "in",
        "for",
        "and",
        "or",
        "nor",
        "but",
        "so",
        "yet",
        "it",
        "its",
        "this",
        "that",
        "these",
        "those",
        "with",
        "on",
        "at",
        "by",
        "as",
        "from",
        "into",
        "onto",
        "about",
        "around",
        "you",
        "your",
        "they",
        "their",
        "them",
        "we",
        "our",
        "us",
        "i",
        "my",
        "he",
        "she",
        "his",
        "her",
        "if",
        "when",
        "while",
        "unless",
        "until",
        "than",
        "then",
        "just",
        "only",
        "very",
        "really",
        "most",
        "more",
        "some",
        "any",
        "each",
        "every",
        "all",
        "no",
        "not",
        "can",
        "could",
        "will",
        "would",
        "should",
        "may",
        "might",
        "do",
        "does",
        "did",
        "have",
        "has",
        "had",
        "own",
        "per",
        "always",
        "ever",
        "need",
        "needs",
        # Arabic / Darija
        "في",
        "من",
        "على",
        "إلى",
        "عن",
        "هذا",
        "هذه",
        "أن",
        "إن",
        "ما",
        "لا",
        "مع",
        "كان",
        "هو",
        "هي",
        "و",
        "أو",
        "ديال",
        "غير",
        "باش",
        "فاش",
        # Spanish
        "el",
        "la",
        "los",
        "las",
        "de",
        "del",
        "en",
        "y",
        "que",
        "un",
        "una",
        "por",
        "para",
        "con",
        "es",
        "son",
        "lo",
        "se",
        "su",
    }
)

_TECH_TERMS = frozenset(
    {
        "ai",
        "api",
        "apis",
        "cli",
        "mcp",
        "github",
        "python",
        "rust",
        "react",
        "remotion",
        "kokoro",
        "whisper",
        "soctra",
        "yt-dlp",
        "ffmpeg",
        "tiktok",
        "instagram",
        "youtube",
        "chrome",
        "browser",
        "local",
        "open-source",
        "opensource",
        "free",
        "zero",
        "agent",
        "agents",
        "video",
        "audio",
        "voice",
        "pipeline",
        "transcript",
        "captcha",
        "paywall",
        "budget",
        "budgets",
        "lock",
        "sandbox",
        "sandboxed",
    }
)

_ACTION_VERBS = frozenset(
    {
        "hit",
        "wire",
        "run",
        "build",
        "pair",
        "turn",
        "turns",
        "lock",
        "stop",
        "cap",
        "pay",
        "paying",
        "cut",
        "sync",
        "render",
        "block",
        "protect",
        "stays",
        "touch",
        "extract",
        "automate",
        "highlight",
        "skip",
        "pause",
        "isolate",
        "grabs",
        "builds",
        "keep",
        "keeps",
        "transcribes",
        "renders",
    }
)

_CLEAN_RE = re.compile(r"^[^\w\u064B-\u065F\u0670]+|[^\w\u064B-\u065F\u0670]+$", re.UNICODE)


@dataclass(frozen=True)
class CaptionWord:
    """Spoken word annotated with whether it should pop as a keyword highlight."""

    word: str
    start: float
    end: float
    is_keyword: bool

    def to_dict(self) -> dict[str, Any]:
        return {
            "word": self.word,
            "start": round(self.start, 3),
            "end": round(self.end, 3),
            "is_keyword": self.is_keyword,
        }


def _score_word(raw: str) -> float:
    cleaned = _CLEAN_RE.sub("", raw).strip("_")
    low = cleaned.lower()
    if not low or low in _STOPWORDS:
        return 0.0

    # Highest priority: numbers / prices / metrics
    if any(ch.isdigit() for ch in low):
        return 100.0
    # Tech acronyms, hyphenated tech terms, or CamelCase
    if low in _TECH_TERMS or "-" in low or (any(c.isupper() for c in cleaned[1:]) and len(cleaned) > 2):
        return 80.0
    if cleaned.isupper() and len(cleaned) >= 2:
        return 75.0
    # Strong action verbs
    if low in _ACTION_VERBS:
        return 60.0
    # Content nouns / longer descriptive words
    if len(low) >= 6:
        return 35.0
    if len(low) >= 4:
        return 20.0
    return 0.0


def classify_caption_keywords(
    words: list[WordTiming],
    chunk_size: int = 5,
    max_highlights_per_chunk: int = 2,
    forced_keywords: set[str] | None = None,
) -> list[CaptionWord]:
    """Tag at most 1-2 meaningful keywords per chunk, prioritizing loop reveal_words."""
    if not words:
        return []
    cap = max(1, min(2, max_highlights_per_chunk))
    forced = {_CLEAN_RE.sub("", k).strip("_").lower() for k in (forced_keywords or set()) if k.strip()}
    result: list[CaptionWord] = []

    for start_idx in range(0, len(words), chunk_size):
        chunk = words[start_idx : start_idx + chunk_size]
        scored: list[tuple[float, int]] = []
        for idx, w in enumerate(chunk):
            cleaned = _CLEAN_RE.sub("", w.word).strip("_").lower()
            sc = _score_word(w.word)
            if cleaned and cleaned in forced:
                sc = max(sc, 200.0)
            scored.append((sc, idx))
        positive = [(score, idx) for score, idx in scored if score > 0.0]
        positive.sort(key=lambda item: (-item[0], item[1]))
        chosen = {idx for _, idx in positive[:cap]}

        for idx, w in enumerate(chunk):
            cleaned = _CLEAN_RE.sub("", w.word).strip("_").lower()
            is_kw = (idx in chosen) or (cleaned in forced and len(forced) > 0)
            result.append(
                CaptionWord(
                    word=w.word,
                    start=w.start,
                    end=w.end,
                    is_keyword=is_kw,
                )
            )
    return result
