"""`rfdata extract`: pinned source files -> intermediate JSON in .cache/extract/ (no interpretation of meaning yet)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from . import efis, paths
from .ratel.extract import extract_raw
from .ratel.notes import extract_notes
from .ratel.parse import parse_table
from .sources import load_sources
from .srs.prilog7 import extract_prilog7
from .srs.rules import extract_repeater_tables


def _write(name: str, obj: Any) -> None:
    paths.EXTRACT_DIR.mkdir(parents=True, exist_ok=True)
    (paths.EXTRACT_DIR / name).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")


def read_extract(name: str) -> Any:
    p = paths.EXTRACT_DIR / name
    if not p.exists():
        raise FileNotFoundError(f"{p} missing: run `rfdata extract` first")
    return json.loads(p.read_text(encoding="utf-8"))


def run_extract() -> None:
    sources = load_sources()

    def pdf(sid: str) -> Path:
        p = sources[sid].cache_path
        if not p.exists():
            raise FileNotFoundError(f"{p} missing: run `rfdata fetch` first")
        return p

    raw = extract_raw(pdf("ratel-t1"))
    bands, used_fn, warnings = parse_table(raw)
    _write(
        "ratel_table.json",
        {"bands": bands, "used_footnotes": sorted(used_fn), "warnings": raw["warnings"] + warnings},
    )
    print(
        f"  ratel-t1: {len(bands)} rows, {len(used_fn)} footnote ids referenced, {len(raw['warnings']) + len(warnings)} warnings"
    )

    notes = extract_notes(pdf("ratel-uredba"))
    _write("ratel_notes.json", notes)
    print(f"  ratel-uredba: {len(notes)} footnote texts")

    en = efis.fetch_texts(used_fn)
    _write("efis_en.json", en)
    print(f"  efis: {len(en)} English texts")

    cells = extract_prilog7(pdf("srs-p7-uhf"))
    _write("prilog7.json", cells)
    print(f"  srs-p7-uhf: {len(cells)} channel cells")

    rules = extract_repeater_tables(pdf("srs-rpt-2025"))
    _write("srs_rules.json", rules)
    print(f"  srs-rpt-2025: {len(rules)} repeater channels")
