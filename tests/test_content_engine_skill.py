from pathlib import Path
import pytest

from soctra.config import load_config
from soctra.models import ConfigError


def test_content_engine_skill_exists_and_has_required_rules() -> None:
    skill_path = Path(".agents/skills/soctra-content-engine/SKILL.md")
    assert skill_path.is_file()
    content = skill_path.read_text(encoding="utf-8")

    assert content.startswith("---\n")
    assert "name: soctra-content-engine" in content
    assert "description:" in content
    assert "Never copy another creator's footage, voices, music, or words" in content
    assert "Everything stays local" in content
    assert "max_reels_per_session" in content
    assert "max_sessions_per_day" in content
    assert "Never post without explicit human approval" in content


def test_research_config_defaults_and_overrides(tmp_path: Path) -> None:
    cfg = load_config(config_path=None)
    assert cfg.research.max_reels_per_session == 30
    assert cfg.research.max_sessions_per_day == 2

    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text("[research]\nmax_reels_per_session = 15\nmax_sessions_per_day = 1\n", encoding="utf-8")
    cfg2 = load_config(config_path=toml_path)
    assert cfg2.research.max_reels_per_session == 15
    assert cfg2.research.max_sessions_per_day == 1


def test_invalid_research_budget_raises_config_error(tmp_path: Path) -> None:
    toml_path = tmp_path / "soctra.toml"
    toml_path.write_text("[research]\nmax_reels_per_session = 0\n", encoding="utf-8")
    with pytest.raises(ConfigError, match="max_reels_per_session"):
        load_config(config_path=toml_path)


@pytest.mark.parametrize(
    "skill_name",
    ["default-mode", "mode2", "mode5", "mode6", "mode7", "mode8", "soctra-research", "soctra-analyze-ref"],
)
def test_modular_skills_exist_and_have_valid_frontmatter(skill_name: str) -> None:
    path = Path(f".agents/skills/{skill_name}/SKILL.md")
    assert path.is_file(), f"Missing skill file: {path}"
    content = path.read_text(encoding="utf-8")
    assert content.startswith("---\n")
    assert f"name: {skill_name}" in content
    assert "description:" in content
