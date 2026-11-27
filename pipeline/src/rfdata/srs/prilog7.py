"""SRS Prilog 7 (2025-03): the complete 70 cm channel grid U0-U800 as a one-page PDF drawn from an Excel sheet.

Each cell holds a frequency (kHz with thousands separator, e.g. `430,025.0`) and tokens to its left: `U<n>` (this
channel), `RU<k>` (repeater whose OUTPUT is U<k>; on an input channel it names the repeater paired with it),
`SU<k>` (old simplex designator). Text colour encodes the channel type; the PDF has no legend, so the colours are
recorded raw and only the unambiguous ones (purple analog FM repeater, dark red digital repeater, grey = struck
out / unavailable) are interpreted.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pdfplumber

FREQ = re.compile(r"^\d{3},\d{3}\.\d$")
TOK = re.compile(r"^(RU|SU|U)(\d+)(X?)$")
BASE_HZ = 430_000_000
RASTER_HZ = 12_500
N_CHANNELS = 801  # U0 .. U800

COLOR_NAMES = {
    "[0.6, 0.0, 1.0]": "purple",
    "[0.753, 0.0, 0.0]": "dark-red",
    "[0.0, 0.0, 1.0]": "blue",
    "[0.275, 0.471, 0.525]": "teal",
    "[0.8]": "grey",
    "[0.0, 0.69, 0.941]": "light-blue",
    "[0.0, 0.69, 0.314]": "green",
    "[0.439, 0.188, 0.627]": "violet",
    "[0.0]": "black",
}
FILL_NAMES = {
    "[0.8, 1.0, 0.8]": "light-green",
    "[1.0, 1.0, 0.8]": "light-yellow",
    "[1.0, 0.8, 0.8]": "light-red",
    "[0.8, 1.0, 1.0]": "light-cyan",
}


def _col(c: Any) -> Any:
    return [round(x, 3) for x in c] if isinstance(c, (list, tuple)) else c


def freq_hz(n: int) -> int:
    return BASE_HZ + n * RASTER_HZ


def extract_prilog7(pdf_path: Path) -> list[dict[str, Any]]:
    """-> 801 cells [{n, pdf_freq_text, labels: [{text, color, fill, link, disabled}], roles, legacy}]."""
    with pdfplumber.open(pdf_path) as pdf:
        p = pdf.pages[0]
        words = [w for w in p.extract_words(extra_attrs=["non_stroking_color", "fontname", "size"]) if w["size"] >= 3.5]
        rects = [r for r in p.rects if r["fill"]]
        links = p.hyperlinks

    def fill_at(x: float, y: float) -> Any:
        best: tuple[float, Any] | None = None
        for r in rects:
            c = _col(r["non_stroking_color"])
            if c in ([0.8], [0.0], 0.8, 0.0, [0.275, 0.471, 0.525]):
                continue
            if r["x0"] - 0.3 <= x <= r["x1"] + 0.3 and r["top"] - 0.3 <= y <= r["bottom"] + 0.3:
                area = (r["x1"] - r["x0"]) * (r["bottom"] - r["top"])
                if area < 400 and (best is None or area < best[0]):
                    best = (area, c)
        return best[1] if best else None

    def link_at(w: dict[str, Any]) -> str | None:
        for lk in links:
            if (
                lk["x0"] - 1 <= (w["x0"] + w["x1"]) / 2 <= lk["x1"] + 1
                and lk["top"] - 1 <= (w["top"] + w["bottom"]) / 2 <= lk["bottom"] + 1
            ):
                return lk.get("uri")
        return None

    rows: dict[float, list[dict[str, Any]]] = {}
    for w in words:
        k = next((r for r in rows if abs(r - w["top"]) <= 1.2), w["top"])
        rows.setdefault(k, []).append(w)

    cells: dict[int, dict[str, Any]] = {}
    for top in sorted(rows):
        r = sorted(rows[top], key=lambda w: w["x0"])
        prev_x = 0.0
        for w in r:
            if FREQ.match(w["text"]):
                khz = float(w["text"].replace(",", ""))
                n = round((khz - BASE_HZ / 1000) / (RASTER_HZ / 1000))
                toks = [t for t in r if prev_x <= t["x0"] < w["x0"] and TOK.match(t["text"])]
                prev_x = w["x1"]
                cells[n] = {"n": n, "w": w, "toks": toks, "cy": (w["top"] + w["bottom"]) / 2}

    missing = [n for n in range(N_CHANNELS) if n not in cells]
    if missing:
        raise ValueError(f"Prilog 7: channels not found in PDF: {missing[:10]} ...")

    out: list[dict[str, Any]] = []
    for n in range(N_CHANNELS):
        c = cells[n]
        w = c["w"]
        expected = f"{freq_hz(n) / 1000:,.1f}"
        if w["text"] != expected:
            raise ValueError(f"Prilog 7: U{n} frequency text {w['text']!r} != {expected!r}")
        labels: list[dict[str, Any]] = []
        roles: list[dict[str, Any]] = []
        legacy: list[str] = []
        for t in c["toks"]:
            m = TOK.match(t["text"])
            assert m
            pre, num = m.group(1), int(m.group(2))
            tcol = str(_col(t["non_stroking_color"]))
            disabled = tcol == "[0.8]"
            labels.append(
                {
                    "text": t["text"],
                    "color": COLOR_NAMES.get(tcol, tcol),
                    "fill": FILL_NAMES.get(str(fill_at((t["x0"] + t["x1"]) / 2, c["cy"]))),
                    "link": link_at(t),
                    "disabled": disabled,
                }
            )
            if pre == "U" and num != n:
                raise ValueError(f"Prilog 7: token {t['text']} at U{n}")
            if pre == "RU":
                roles.append({"role": "output" if num == n else "input", "repeater": num, "disabled": disabled})
            if pre == "SU":
                if num >= 400:
                    assert num == n, (t["text"], n)
                else:
                    legacy.append(t["text"])
        out.append(
            {
                "n": n,
                "pdf_freq_text": w["text"],
                "labels": labels,
                "roles": roles,
                "legacy": legacy,
                "freq_color": COLOR_NAMES.get(str(_col(w["non_stroking_color"]))),
                "freq_fill": FILL_NAMES.get(str(fill_at((w["x0"] + w["x1"]) / 2, c["cy"]))),
            }
        )
    return out
