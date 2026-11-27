"""English footnote texts from the ECO EFIS API (https://efisapi.cept.org, undocumented, Swagger at /v2/api-docs).

`fetch` stores the four pinned list responses (footnote and allocation ranges for ITU Region 1 and the European
ECA table); this module maps footnote names to EFIS ids and downloads the texts of the referenced footnotes into
.cache/efis/footnotes/<id>.json (cached between runs).
"""

from __future__ import annotations

import json
import time
from collections.abc import Iterator
from typing import Any

import httpx

from . import paths
from .sources import USER_AGENT, load_sources
from .text import clean_en


def _iter_fns(path: Any) -> Iterator[dict[str, Any]]:
    d = json.loads(path.read_text(encoding="utf-8"))
    for r in d.get("footnoteRanges", []):
        yield from r["footnotes"]
    for r in d.get("allocationRanges", []):
        for a in r["allocations"]:
            yield from a.get("footnotes") or []


def efis_index() -> dict[str, tuple[str, int, str]]:
    """footnote name (as used in the Serbian table: '5.100', 'ECA37') -> (region, efis id, efis name)."""
    src = load_sources()["efis"]
    idmap: dict[str, tuple[str, int, str]] = {}
    for region, fn_part, alloc_part in (("ITU", "fn-itu", "alloc-itu"), ("ECA", "fn-eca", "alloc-eca")):
        for part in (fn_part, alloc_part):
            for fn in _iter_fns(src.part_path(part)):
                name = fn["name"].replace(" ", "")
                if region == "ECA" and not name.startswith("ECA") and name[0].isdigit():
                    name = "ECA" + name
                idmap.setdefault(name, (region, fn["id"], fn["name"]))
    return idmap


def fetch_texts(names: set[str]) -> dict[str, dict[str, Any]]:
    """-> {name: {efisId, efisName, region, text}} for every non-SRB name found in EFIS."""
    idmap = efis_index()
    cache_dir = paths.CACHE_DIR / "efis" / "footnotes"
    cache_dir.mkdir(parents=True, exist_ok=True)
    out: dict[str, dict[str, Any]] = {}
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    with httpx.Client(headers=headers, timeout=30.0, follow_redirects=True) as client:
        for name in sorted(names):
            if name.startswith("SRB") or name not in idmap:
                continue
            region, fid, efis_name = idmap[name]
            cached = cache_dir / f"{fid}.json"
            if cached.exists():
                d = json.loads(cached.read_text(encoding="utf-8"))
            else:
                resp = client.get(f"{load_sources()['efis'].base_url}/footnotes/{fid}")
                resp.raise_for_status()
                d = resp.json()
                cached.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
                time.sleep(0.1)
            out[name] = {
                "efisId": fid,
                "efisName": efis_name,
                "region": region,
                "text": clean_en(d.get("text") or ""),
            }
    return out
