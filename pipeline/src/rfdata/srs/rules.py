"""SRS Pravilnik o mreži radio-amaterskih repetitora (2025-03-20), Prilog 3: repeater channel tables.

Table 1 (144 MHz): RV48-RV63, Table 2 (432 MHz): RU368-RU396 (even only), Table 3 (1.2 GHz): RM0-RM19.
Rows come in two column blocks per line: `designator [(legacy)] output input`, frequencies in MHz with decimal comma.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import pdfplumber

from ..text import mhz

ROW_RE = re.compile(r"\b(R[VUM]\d+)(?:\s*\((R\d+)\))?\s+(\d+,\d+)\s+(\d+,\d+)")
PAGES = (9, 10)  # 1-based PDF pages holding Prilog 3


def extract_repeater_tables(pdf_path: Path) -> dict[str, dict[str, Any]]:
    """-> {designator: {out_hz, in_hz, legacy: [..], page}}"""
    out: dict[str, dict[str, Any]] = {}
    with pdfplumber.open(pdf_path) as pdf:
        for pno in PAGES:
            text = pdf.pages[pno - 1].extract_text() or ""
            for m in ROW_RE.finditer(text):
                des, legacy, o, i = m.groups()
                out[des] = {
                    "out_hz": mhz(o.replace(",", ".")),
                    "in_hz": mhz(i.replace(",", ".")),
                    "legacy": [legacy] if legacy else [],
                    "page": pno,
                }
    return out
