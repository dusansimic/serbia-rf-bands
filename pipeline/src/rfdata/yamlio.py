"""Loading hand-maintained YAML from pipeline/manual/."""

from __future__ import annotations

from typing import Any

import yaml

from . import paths


def load_manual(name: str) -> Any:
    with (paths.MANUAL_DIR / name).open(encoding="utf-8") as fh:
        return yaml.safe_load(fh)
