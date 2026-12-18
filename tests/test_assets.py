from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import pytest

from soctra.assets import find_assets, load_library, recolor_svg_text
from soctra.assets_import import inspect_svg_colors_and_drawability, run_svgo_batch
from soctra.config import load_config
from soctra.models import SoctraError, ToolMissingError


def _make_mini_lib(tmp_path: Path, lic: str = "CC0-1.0", family: str = "open-doodles") -> Path:
    lib = tmp_path / "lib"
    (lib / "objects").mkdir(parents=True)
    (lib / "licenses").mkdir(parents=True)
    (lib / "licenses" / "test.txt").write_text("CC0 1.0 proof", encoding="utf-8")

    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#000000" d="M2 2h20v20H2z"/></svg>'
    svg_path = lib / "objects" / "lock.svg"
    svg_path.write_text(svg, encoding="utf-8")
    sha = hashlib.sha256(svg_path.read_bytes()).hexdigest()

    manifest = [
        {
            "id": f"{family}-lock",
            "file": "objects/lock.svg",
            "original_filename": "lock.svg",
            "sha256": sha,
            "source": "Test Source",
            "family": family,
            "license": lic,
            "license_url": "https://example.org/license",
            "license_file": "licenses/test.txt",
            "download_date": "2026-12-18",
            "tags": ["lock", "security", "money"],
            "style": "doodle",
            "colors": ["#000000"],
            "ink_color": "#000000",
            "accent_color": None,
            "recolorable": True,
            "drawable": False,
        }
    ]
    (lib / "index.json").write_text(json.dumps(manifest), encoding="utf-8")
    return lib


def test_load_library_rejects_disallowed_license(tmp_path: Path) -> None:
    lib = _make_mini_lib(tmp_path, lic="CC-BY-4.0")
    with pytest.raises(SoctraError, match="disallowed or unconfirmed license"):
        load_library(lib)


def test_synonym_map_paywall_finds_lock_and_logs_missing(tmp_path: Path) -> None:
    lib = _make_mini_lib(tmp_path)
    matches = find_assets("paywall", family="open-doodles", library_dir=lib)
    assert len(matches) == 1
    assert matches[0].id == "open-doodles-lock"
    assert matches[0].is_fallback is False

    # Unknown term should fall back to Lucide and log the missing keyword
    miss = find_assets("quantum-pineapple", family="open-doodles", library_dir=lib)
    assert len(miss) == 1
    assert miss[0].is_fallback is True
    assert miss[0].lucide_icon == "sparkles"
    log_text = (lib / "missing_keywords.log").read_text(encoding="utf-8")
    assert "quantum-pineapple" in log_text


def test_family_isolation_never_mixes_families(tmp_path: Path) -> None:
    lib = _make_mini_lib(tmp_path, family="undraw")
    matches = find_assets("lock", family="open-doodles", library_dir=lib, log_missing=False)
    assert len(matches) == 1
    assert matches[0].is_fallback is True
    assert matches[0].family == "lucide"


def test_svgo_cleaner_strips_scripts_external_links_converts_shapes_and_rejects_oversize(tmp_path: Path) -> None:
    dirty_svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">'
        '<script>alert(1)</script>'
        '<a xlink:href="https://evil.example/payload"><rect x="10" y="10" width="80" height="80" fill="#111111"/></a>'
        '<circle cx="50" cy="50" r="20" stroke="#e8452c" fill="none" onclick="evil()"/>'
        "</svg>"
    )
    out_file = tmp_path / "cleaned.svg"
    huge_svg = '<svg xmlns="http://www.w3.org/2000/svg">' + ('<path d="M0 0h10v10z"/>' * 12000) + "</svg>"

    results = run_svgo_batch(
        [
            {"id": "ok", "rawSvg": dirty_svg, "outputPath": str(out_file)},
            {"id": "huge", "rawSvg": huge_svg, "outputPath": str(tmp_path / "huge.svg")},
        ]
    )
    assert results[0]["ok"] is True
    cleaned = out_file.read_text(encoding="utf-8")
    assert "<script" not in cleaned.lower()
    assert "evil.example" not in cleaned
    assert "onclick" not in cleaned.lower()
    assert "<path" in cleaned
    assert "<rect" not in cleaned and "<circle" not in cleaned

    info = inspect_svg_colors_and_drawability(cleaned)
    assert info["ink_color"] == "#111111"
    assert info["accent_color"] == "#e8452c"
    assert info["drawable"] is True

    recolored = recolor_svg_text(cleaned, "#14110F", "#2B3A67", ink_source=info["ink_color"], accent_source=info["accent_color"])
    assert "#14110F" in recolored
    assert "#2B3A67" in recolored

    assert results[1]["ok"] is False
    assert "limit" in results[1]["error"].lower()


def test_real_asset_library_integrity_and_config() -> None:
    cfg = load_config()
    assert cfg.assets.default_family == "tabler"

    entries = load_library(cfg.assets.library_dir, verify_hashes=True)
    assert len(entries) >= 140
    assert all(e.family != "open-doodles" for e in entries)
    assert (cfg.assets.library_dir / "contact-sheet.html").is_file()
    for e in entries:
        assert (cfg.assets.library_dir / e.file).stat().st_size <= 204800


def test_resolve_scene_illustrations_enforces_single_family(tmp_path: Path) -> None:
    from soctra.assets import resolve_scene_illustrations
    from soctra.video import SceneSpec

    scenes_ok = [
        SceneSpec(type="kinetic_text", title="Hook", start=0.0, end=2.0, illustration_id="tabler-lock"),
        SceneSpec(type="big_number", title="Num", start=2.0, end=4.0, illustration_id="lucide:rocket"),
    ]
    resolved = resolve_scene_illustrations(scenes_ok, active_family="tabler")
    assert "tabler-lock" in resolved
    assert resolved["tabler-lock"]["recolorable"] is True
    assert resolved["tabler-lock"]["drawable"] is True
    assert resolved["lucide:rocket"]["family"] == "lucide"

    scenes_bad = [
        SceneSpec(type="kinetic_text", title="Mix", start=0.0, end=2.0, illustration_id="phosphor-robot"),
    ]
    with pytest.raises(SoctraError, match="Style consistency error"):
        resolve_scene_illustrations(scenes_bad, active_family="tabler")


def test_run_svgo_batch_raises_tool_missing_when_svgo_not_installed(tmp_path: Path) -> None:
    vdir = tmp_path / "video"
    (vdir / "scripts").mkdir(parents=True)
    (vdir / "scripts" / "clean_svg.mjs").write_text("// stub", encoding="utf-8")

    with pytest.raises(ToolMissingError, match="npm install"):
        run_svgo_batch([], video_dir=vdir)
