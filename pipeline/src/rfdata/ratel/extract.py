"""Pass 1: geometry-based raw extraction of RATEL Table 1 (unofficial consolidated text, 130 landscape pages).

Table layout: 8 columns with constant x boundaries on every page. Rows are delimited by horizontal rules; green band
header rows hold the range label. Text is assigned to columns by character centre so that text overflowing a cell
border is not glued to the neighbouring column.

Output (raw.json): {"bands": [{range_text, page, cells: [{page, alloc_lines: [{text, bold, anybold}], rows: [{col: [lines]}]}]}],
                   "warnings": [...]}
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pdfplumber

from ..text import RANGE_RE

# column x-boundaries (constant on all 130 pages; verified). Isolated here: a layout change upstream breaks only this.
BOUNDS = [51, 151.5, 287.5, 410.5, 543.5, 609.5, 667.5, 703.5, 773]
COLS = ["range", "alloc", "application", "condition", "regulation", "standard", "licensing", "transfer"]

Word = dict[str, Any]


def col_of(x0: float) -> int:
    for i in range(len(BOUNDS) - 1):
        if x0 < BOUNDS[i + 1] - 0.5:
            return i
    return len(BOUNDS) - 2


def group_lines(words: list[Word], tol: float = 2.5) -> list[dict[str, Any]]:
    """Group words into text lines (same page, tops within `tol`)."""
    lines: list[dict[str, Any]] = []
    for w in sorted(words, key=lambda w: (w.get("pno", 0), round(w["top"]), w["x0"])):
        if lines and lines[-1]["pno"] == w.get("pno", 0) and abs(lines[-1]["top"] - w["top"]) <= tol:
            lines[-1]["words"].append(w)
        else:
            lines.append({"top": w["top"], "pno": w.get("pno", 0), "words": [w]})
    out: list[dict[str, Any]] = []
    for ln in lines:
        ws = sorted(ln["words"], key=lambda w: w["x0"])
        out.append(
            {
                "text": " ".join(w["text"] for w in ws),
                "bold": all("Bold" in w["fontname"] for w in ws),
                "anybold": any("Bold" in w["fontname"] for w in ws),
                "top": round(ln["top"], 1),
            }
        )
    return out


def extract_raw(pdf_path: Path) -> dict[str, Any]:
    bands: list[dict[str, Any]] = []
    warnings: list[str] = []
    cur_band: dict[str, Any] | None = None
    cur_cell: dict[str, Any] | None = None
    cur_row: dict[str, Any] | None = None

    def new_cell(page: int) -> None:
        nonlocal cur_cell, cur_row
        if cur_band is None:
            warnings.append(f"p{page}: cell before first band")
            return
        cur_cell = {"alloc_words": [], "rows": [], "page": page}
        cur_band["cells"].append(cur_cell)
        cur_row = None

    def new_row(page: int) -> None:
        nonlocal cur_row
        if cur_cell is None:
            new_cell(page)
        assert cur_cell is not None
        cur_row = {"words": [], "page": page}
        cur_cell["rows"].append(cur_row)

    with pdfplumber.open(pdf_path) as pdf:
        for pno, pg in enumerate(pdf.pages):
            vtop = min(r["top"] for r in pg.rects if r["height"] > 2)
            vbot = max(r["bottom"] for r in pg.rects if r["height"] > 2)
            rules = [r for r in pg.rects if r["height"] < 2]
            words: list[Word] = []
            for ci in range(len(BOUNDS) - 1):
                lo, hi = BOUNDS[ci], BOUNDS[ci + 1]
                sub = pg.filter(
                    lambda o, lo=lo, hi=hi: o.get("object_type") != "char" or lo <= (o["x0"] + o["x1"]) / 2 < hi
                )
                for w in sub.extract_words(extra_attrs=["fontname"], use_text_flow=False):
                    w["x0"] = min(max(w["x0"], lo + 0.6), hi - 1.0)
                    w["pno"] = pno
                    words.append(w)
            words = [w for w in words if w["top"] >= vtop - 1 and w["bottom"] <= vbot + 1]
            # boundaries: (y, kind), kind in {"cell", "row", "band:<label>"}
            bnds: list[tuple[float, str]] = []
            for r in rules:
                y = r["top"]
                if r["x0"] <= 153 and r["x1"] >= 286:
                    bnds.append((y, "cell"))
                elif r["x0"] <= 289 and r["x1"] >= 700:
                    bnds.append((y, "row"))
            hdr_words = [w for w in words if col_of(w["x0"]) == 0]
            for hl in group_lines(hdr_words):
                if RANGE_RE.match(hl["text"]):
                    bnds.append((hl["top"] - 0.01, "band:" + hl["text"]))
            bnds.sort(key=lambda b: b[0])
            events: list[tuple[float, str]] = []
            for y, k in bnds:
                if (
                    events
                    and abs(events[-1][0] - y) < 1.0
                    and not k.startswith("band")
                    and not events[-1][1].startswith("band")
                ):
                    if k == "cell":
                        events[-1] = (events[-1][0], "cell")
                    continue
                events.append((y, k))
            segs: list[tuple[float, float, str]] = []
            prev_y, prev_k = vtop - 0.5, "cont"
            for y, k in events:
                if abs(y - vtop) < 1.5 and prev_k == "cont":
                    prev_k = k
                    continue
                segs.append((prev_y, y, prev_k))
                prev_y, prev_k = y, k
            segs.append((prev_y, vbot + 1, prev_k))
            if pno == 0:
                # drop the column header block: everything before the first band header
                first_band = next(i for i, s in enumerate(segs) if s[2].startswith("band"))
                segs = segs[first_band:]
            for y0, y1, k in segs:
                seg_words = [w for w in words if y0 - 0.5 <= w["top"] < y1 - 0.5 and col_of(w["x0"]) > 0]
                if k.startswith("band:"):
                    cur_band = {"range_text": k[5:], "page": pno + 1, "cells": []}
                    bands.append(cur_band)
                    cur_cell = None
                    cur_row = None
                    hdr_extra = [w for w in seg_words if w["top"] < y0 + 6]
                    if hdr_extra:
                        warnings.append(
                            f"p{pno + 1}: text in band header row {cur_band['range_text']}: "
                            f"{[w['text'] for w in hdr_extra]}"
                        )
                    seg_words = [w for w in seg_words if w["top"] >= y0 + 6]
                    if seg_words:
                        new_cell(pno + 1)
                        new_row(pno + 1)
                elif k == "cell":
                    new_cell(pno + 1)
                    new_row(pno + 1)
                elif k == "row" or cur_row is None:  # "row", or a continuation from the previous page
                    new_row(pno + 1)
                for w in seg_words:
                    assert cur_cell is not None and cur_row is not None
                    if col_of(w["x0"]) == 1:
                        cur_cell["alloc_words"].append(w)
                    else:
                        cur_row["words"].append(w)

    out: list[dict[str, Any]] = []
    for b in bands:
        ob: dict[str, Any] = {"range_text": b["range_text"], "page": b["page"], "cells": []}
        for c in b["cells"]:
            oc: dict[str, Any] = {
                "page": c["page"],
                "alloc_lines": [
                    {k: v for k, v in ln.items() if k not in ("top", "pno")} for ln in group_lines(c["alloc_words"])
                ],
                "rows": [],
            }
            for r in c["rows"]:
                orow: dict[str, list[str]] = {}
                for ci in range(2, len(COLS)):
                    ws = [w for w in r["words"] if col_of(w["x0"]) == ci]
                    if ws:
                        orow[COLS[ci]] = [ln["text"] for ln in group_lines(ws)]
                if orow:
                    oc["rows"].append(orow)
            if oc["alloc_lines"] or oc["rows"]:
                ob["cells"].append(oc)
        out.append(ob)
    return {"bands": out, "warnings": warnings}
