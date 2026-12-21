from __future__ import annotations

import json
import subprocess
from unittest.mock import patch

import pytest

from soctra.discovery import (
    DiscoveryItem,
    discover_topics,
    discovery_items_to_facts,
    parse_discovery_json,
)
from soctra.models import SoctraError, ToolMissingError


def test_parse_discovery_json_handles_list_and_wrapped_dict() -> None:
    payload = json.dumps(
        {
            "items": [
                {
                    "title": "Local LLM runs on CPU at 40 tok/s",
                    "url": "https://reddit.com/r/LocalLLaMA/comments/abc",
                    "author": "alice",
                    "summary": "Benchmark on 16GB laptop with int4 quantization.",
                    "score": 412,
                },
                {
                    "name": "soctra-repo",
                    "html_url": "https://github.com/example/repo",
                    "description": "Fast local video pipeline",
                    "stargazers_count": 99,
                },
            ]
        }
    )
    items = parse_discovery_json(payload, source="reddit")
    assert len(items) == 2
    assert items[0].source == "reddit"
    assert items[0].score == 412
    assert items[0].author == "alice"
    assert items[1].title == "soctra-repo"
    assert items[1].score == 99


def test_discover_topics_raises_tool_missing_when_binary_absent() -> None:
    with patch("soctra.discovery.shutil.which", return_value=None):
        with pytest.raises(ToolMissingError, match="agent-reach"):
            discover_topics("reddit", "local ai")


def test_discover_topics_invokes_subprocess_safely_without_shell() -> None:
    fake_json = json.dumps(
        [{"title": "SQLite WAL benchmarks", "url": "https://example.com/1", "score": 50}]
    )
    fake_proc = subprocess.CompletedProcess(args=[], returncode=0, stdout=fake_json, stderr="")

    with (
        patch("soctra.discovery.shutil.which", return_value="/usr/local/bin/agent-reach"),
        patch("soctra.discovery.subprocess.run", return_value=fake_proc) as mock_run,
    ):
        items = discover_topics("twitter", "sqlite performance", limit=5)

    assert len(items) == 1
    assert items[0].source == "x"
    assert items[0].title == "SQLite WAL benchmarks"
    called_args, called_kwargs = mock_run.call_args
    assert called_args[0] == [
        "/usr/local/bin/agent-reach",
        "search",
        "x",
        "sqlite performance",
        "--limit",
        "5",
        "--json",
    ]
    assert called_kwargs["shell"] is False


def test_discover_topics_validates_inputs() -> None:
    with pytest.raises(SoctraError, match="Unsupported discovery source"):
        discover_topics("myspace", "test")
    with pytest.raises(SoctraError, match="empty"):
        discover_topics("reddit", "   ")
    with pytest.raises(SoctraError, match="between 1 and 100"):
        discover_topics("reddit", "ai", limit=0)


def test_discovery_items_to_facts_creates_grounded_research_facts() -> None:
    items = [
        DiscoveryItem(
            source="github",
            title="Kokoro-82M ONNX",
            url="https://github.com/thewh1teagle/kokoro-onnx",
            summary="Runs Apache 2.0 TTS on CPU.",
        )
    ]
    facts = discovery_items_to_facts(items, prefix="gh")
    assert len(facts) == 1
    assert facts[0].fact_id == "gh_1"
    assert "Kokoro-82M ONNX" in facts[0].claim
    assert "Runs Apache 2.0 TTS on CPU." in facts[0].claim
    assert facts[0].source == "https://github.com/thewh1teagle/kokoro-onnx"
