"""Annex 1 of the Uredba (SG RS 9/2024, pages 10-27 of the PDF): Serbian footnote texts (ITU, ECA, national SRB).

The annex is a two-column text PDF. Amendment texts (31/25, 76/25 are scanned images) are merged later from
manual/footnotes-amendments.yaml.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pdfplumber

from ..text import CYR2LAT_LOOKALIKE

HDR_RE = re.compile(r"^(\d{1,3}|Број 9|5\. фебруар 2024\.|Број 9 5\. фебруар 2024\.|5\. фебруар 2024\. Број 9)$")
ID_RE = re.compile(
    r"^(SRB\s?\d+[A-ZА-Я]{0,2}(?=\s)|RR\s*5\.\d+[A-ZА-Я]{0,2}?(?=\s|[А-Я][а-я])|5\.\d+[A-ZА-Я]{0,2}?(?=\s+[А-Я][а-я])"
    r"|ECA\s?\d+[A-ZА-Я]?(?=\s))\s*(.*)$"
)
MIDLINE_RR = re.compile(r"(?<=\S)\s*(?=RR\s?5\.\d+)")
FIRST_PAGE, LAST_PAGE = 9, 26  # 0-based page indexes of Prilog 1


def norm_id(raw: str) -> str:
    return raw.replace("RR", "").strip().translate(CYR2LAT_LOOKALIKE).replace(" ", "")


def column_text(pdf: pdfplumber.pdf.PDF, first: int, last: int) -> list[tuple[int, str]]:
    out: list[tuple[int, str]] = []
    for i in range(first, last + 1):
        pg = pdf.pages[i]
        mid = pg.width / 2
        for x0, x1 in [(0, mid), (mid, pg.width)]:
            c = pg.filter(lambda o, x0=x0, x1=x1: o.get("object_type") != "char" or x0 <= (o["x0"] + o["x1"]) / 2 < x1)
            for ln in (c.extract_text() or "").splitlines():
                ln = ln.strip()
                if HDR_RE.match(ln):
                    continue
                for part in MIDLINE_RR.split(ln):
                    if part.strip():
                        out.append((i + 1, part.strip()))
    return out


def join_lines(lines: list[str]) -> str:
    s = ""
    for ln in lines:
        if s.endswith("-") and ln and ln[0].islower():
            s = s[:-1] + ln  # de-hyphenate line-break hyphenation
        elif s.endswith(("–", "-")):
            s = s + ln
        else:
            s = (s + " " + ln) if s else ln
    s = re.sub(r"\s+–", "–", s)  # "415 –435" -> "415–435"
    return re.sub(r"\s{2,}", " ", s).strip()


def extract_notes(pdf_path: Path) -> dict[str, dict[str, Any]]:
    """-> {id: {id, kind: itu|eca|srb, text_sr, page}} (page = 1-based PDF page of the note's first line)."""
    with pdfplumber.open(pdf_path) as pdf:
        lines = column_text(pdf, FIRST_PAGE, LAST_PAGE)
    start = next(i for i, (_, ln) in enumerate(lines) if ln.startswith("ПРЕГЛЕД НОТА КОРИШЋЕНИХ У ПЛАНУ НАМЕНЕ"))
    end = next(i for i, (_, ln) in enumerate(lines) if i > start and ln == "ПРИЛОГ 2")
    notes: dict[str, dict[str, Any]] = {}
    cur: dict[str, Any] | None = None
    for page, ln in lines[start:end]:
        if ln.startswith(("– НОТЕ ИЗ МЕЂУНАРОДНОГ", "– НАЦИОНАЛНЕ", "– НОТЕ ИЗ ЕВРОПСКЕ")):
            cur = None
            continue
        m = ID_RE.match(ln)
        if m:
            nid = norm_id(m.group(1))
            kind = "itu" if nid.startswith("5.") else ("eca" if nid.startswith("ECA") else "srb")
            cur = {"id": nid, "kind": kind, "lines": [m.group(2)], "page": page}
            notes[nid] = cur
        elif cur is not None:
            cur["lines"].append(ln)
    out: dict[str, dict[str, Any]] = {}
    for nid, n in notes.items():
        text = join_lines(n["lines"])
        text = re.sub(r"\s*– НОТЕ ИЗ .*$", "", text)  # trailing section headers that leaked in
        text = re.sub(r"\s*РЕЛЕВАНТНЕ ЗА ПЛАН НАМЕНЕ\.?$", "", text)
        out[nid] = {"id": nid, "kind": n["kind"], "text_sr": text, "page": n["page"]}
    return out
