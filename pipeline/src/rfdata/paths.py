"""Filesystem layout (all paths derived from the package location)."""

from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = PIPELINE_DIR.parent
CACHE_DIR = PIPELINE_DIR / ".cache"
EXTRACT_DIR = CACHE_DIR / "extract"
MANUAL_DIR = PIPELINE_DIR / "manual"
SCHEMA_DIR = PIPELINE_DIR / "schema"
SOURCES_TOML = PIPELINE_DIR / "sources.toml"
REPORT_MD = PIPELINE_DIR / "report.md"
RESEARCH_SOURCES = REPO_ROOT / "research" / "sources"


def out_dir(version: str) -> Path:
    return REPO_ROOT / "apps" / "web" / "public" / "data" / f"v{version}"
