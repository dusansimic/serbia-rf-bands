"""Shared fixtures: the committed generated data (run `uv run rfdata all` to refresh it)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from rfdata import DATA_VERSION, paths


@pytest.fixture(scope="session")
def data_root() -> Path:
    root = paths.out_dir(DATA_VERSION)
    if not (root / "manifest.json").exists():
        pytest.fail(f"{root} is empty: run `uv run rfdata all` first")
    return root


def _read(root: Path, rel: str) -> Any:
    return json.loads((root / rel).read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def manifest(data_root: Path) -> Any:
    return _read(data_root, "manifest.json")


@pytest.fixture(scope="session")
def rows(data_root: Path, manifest: Any) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for d in manifest["decades"]:
        for r in _read(data_root, d["file"])["ranges"]:
            out[r["id"]] = r
    return out


@pytest.fixture(scope="session")
def bands(data_root: Path) -> dict[str, Any]:
    return {b["id"]: b for b in _read(data_root, "ham/bands.json")["bands"]}


@pytest.fixture(scope="session")
def channels(data_root: Path, manifest: Any) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for band_id, ref in manifest["files"]["channels"].items():
        f = _read(data_root, ref["file"])
        out[band_id] = {"file": f, **{c["id"]: c for c in f["channels"]}}
    return out


@pytest.fixture(scope="session")
def footnotes(data_root: Path, manifest: Any) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for ref in manifest["files"]["footnotes"].values():
        out.update(_read(data_root, ref["file"])["footnotes"])
    return out
