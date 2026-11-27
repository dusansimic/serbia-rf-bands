"""Pass 2: semantic parse of raw RATEL rows into allocation rows (Cyrillic, units and footnote ids still raw-ish).

Hard errors: unknown service name (the mapping table is explicit), unparsable range label.
"""

from __future__ import annotations

import re
from itertools import pairwise
from typing import Any

from ..services import INCOMPLETE_NAMES, SERVICE_DEFS
from ..text import CYR2LAT_LOOKALIKE, LAT2CYR_LOOKALIKE, parse_range

FN_TOKEN = r"(?:5\.\d+[A-ZА-Я]{0,2}|SRB\d+[A-ZА-Я]{0,2}|ECA\d+[A-ZА-Я]?)"
FN_LINE_RE = re.compile(rf"^{FN_TOKEN}(?:\s*,\s*{FN_TOKEN})*\s*,?$")

QUALIFIERS: list[tuple[str, str]] = [  # (regex on lower-cased qualifier text, normalised key)
    (r"земља\s*-\s*свемир", "earth-to-space"),
    (r"свемир\s*-\s*земља", "space-to-earth"),
    (r"свемир\s*-\s*свемир", "space-to-space"),
    (r"активно", "active"),
    (r"пасивно", "passive"),
    (r"далеки свемир", "deep-space"),
    (r"земља\s*-\s*ваздухоплов", "ground-to-air"),
    (r"опасност и позивање преко dsc", "distress-and-calling-via-dsc"),
    (r"опасност и позивање", "distress-and-calling"),
    (r"радио-?\s*фарови", "radiobeacons"),
    (r"изузев ваздухопловне мобилне \(r\)", "except-aeronautical-mobile-r"),
    (r"изузев ваздухопловне мобилне", "except-aeronautical-mobile"),
    (r"изузев поморске мобилне сателитске", "except-maritime-mobile-satellite"),
    (r"изузев поморске", "except-maritime-mobile-satellite"),
    (r"^\(r\)|\s\(r\)$|^\(r\)$", "R"),
    (r"\(or\)", "OR"),
]
LICENSING = {"ПЗ": "PZ", "ЈН": "JN", "ПН": "PN", "ОО": "OO"}


class ParseError(ValueError):
    pass


def norm_fn(tok: str) -> str:
    return tok.strip().translate(CYR2LAT_LOOKALIKE)


def join_wrapped(lines: list[str]) -> list[str]:
    """Join wrapped cell lines: continuation if next starts lower-case/')' or prev ends with '-', ',' or '('."""
    out: list[str] = []
    for ln in lines:
        ln = ln.strip()
        if not ln:
            continue
        unit_cont = bool(re.match(r"^(kHz|MHz|GHz|Hz)\b", ln)) and bool(re.search(r"[\d/]$", out[-1] if out else ""))
        if out and (
            unit_cont or ln[0].islower() or ln[0] in ")" or out[-1].endswith(("-", "–", ",", "(", "/", " и", " и/или"))
        ):
            sep = "" if out[-1].endswith(("-", "(", "/")) else " "
            out[-1] = out[-1] + sep + ln
        else:
            out.append(ln)
    return out


def parse_service(text: str) -> dict[str, Any] | None:
    up = re.sub(r"\s+", " ", text.translate(LAT2CYR_LOOKALIKE).upper())
    for d in SERVICE_DEFS:
        name = d.cyrillic
        if not up.startswith(name):
            continue
        # primary = the service name itself is printed in capitals (RR convention, Uredba sec. 10)
        letters = [ch for ch in text.translate(LAT2CYR_LOOKALIKE)[: len(name)] if ch.isalpha()]
        primary = all(ch.isupper() for ch in letters)
        rest = text[len(name) :].strip()
        quals: list[str] = []
        rl = rest.lower()
        for rx, key in QUALIFIERS:
            if re.search(rx, rl):
                if key == "distress-and-calling" and "distress-and-calling-via-dsc" in quals:
                    continue
                if key == "except-aeronautical-mobile" and "except-aeronautical-mobile-r" in quals:
                    continue
                if key == "R" and "except-aeronautical-mobile-r" in quals:
                    continue
                quals.append(key)
        m = re.search(r"\(([\d.]+\s*(?:kHz|MHz|GHz))\)", rest)
        if m:
            quals.append("freq:" + m.group(1))
        return {"service": d.id, "primary": primary, "qualifiers": quals, "rest_sr": rest, "label_sr": text}
    return None


def build_alloc_cell(lines: list[dict[str, Any]], ctx: str) -> tuple[list[dict[str, Any]], list[str]]:
    """Allocation-column lines -> (services, footnote ids)."""
    footnotes: list[str] = []
    acc: list[str] = []
    for ln in lines:
        t = ln["text"].strip()
        tl = t.translate(CYR2LAT_LOOKALIKE)
        if FN_LINE_RE.match(tl) or FN_LINE_RE.match(t):
            footnotes += [norm_fn(x) for x in re.split(r"\s*,\s*", t.strip(" ,")) if x]
            continue
        cont = False
        if acc:
            prev = acc[-1]
            if (
                t[0].islower()
                or (t[0] == "(" and not re.match(r"^\((?:R|OR)\)$", t))
                or t.startswith(("Земља)", "свемир)"))
            ):
                cont = True
            if t in ("(R)", "(OR)"):
                cont = True
            if prev.count("(") > prev.count(")") or prev.endswith(("-", "–")):
                cont = True
            if re.sub(r"\s*\(.*$", "", prev).upper().strip() in INCOMPLETE_NAMES:
                cont = True
        if cont:
            sep = "" if acc[-1].endswith(("-", "–")) else " "
            acc[-1] = acc[-1] + sep + t
        else:
            acc.append(t)
    services: list[dict[str, Any]] = []
    for a in acc:
        s = parse_service(a)
        if s is None:
            raise ParseError(f"{ctx}: unknown service name {a!r} (add it to rfdata.services.SERVICE_DEFS)")
        services.append(s)
    return services, footnotes


def build_row(r: dict[str, list[str]]) -> dict[str, Any]:
    def lines(k: str) -> list[str]:
        return r.get(k, [])

    lic: list[str] = []
    for tok in re.split(r"[\s,/;]+", " ".join(lines("licensing"))):
        if tok:
            code = LICENSING.get(tok.translate(LAT2CYR_LOOKALIKE).upper())
            if code is None:
                raise ParseError(f"unknown licensing code {tok!r}")
            lic.append(code)
    transfer_raw = " ".join(lines("transfer")).strip().upper()
    if transfer_raw not in ("", "ДА", "DA", "НЕ", "NE", "-"):
        raise ParseError(f"unknown transferable value {transfer_raw!r}")
    row: dict[str, Any] = {
        "application_sr": " ".join(join_wrapped(lines("application"))) or None,
        "condition_sr": "\n".join(join_wrapped(lines("condition"))) or None,
        "regulation": join_wrapped(lines("regulation")),
        "standards": list(lines("standard")),
        "licensing": lic,
        "transfer": transfer_raw in ("ДА", "DA"),
    }
    return row


def parse_table(raw: dict[str, Any]) -> tuple[list[dict[str, Any]], set[str], list[str]]:
    """raw.json -> (bands, footnote ids referenced, warnings)."""
    warnings: list[str] = []
    bands: list[dict[str, Any]] = []
    used_fn: set[str] = set()
    for b in raw["bands"]:
        lo, hi = parse_range(b["range_text"])
        band: dict[str, Any] = {
            "id": f"{lo}-{hi}",
            "lowHz": lo,
            "highHz": hi,
            "label": b["range_text"],
            "page": b["page"],
            "allocations": [],
            "footnotes": [],
            "applications": [],
        }
        for ci, c in enumerate(b["cells"]):
            ctx = f"{b['range_text']} (p{c['page']})"
            services, fns = build_alloc_cell(c["alloc_lines"], ctx)
            used_fn.update(fns)
            if not services and fns and not c["rows"]:
                band["footnotes"] += fns  # footnote-only cell => applies to the whole band
                continue
            if not services and fns:
                warnings.append(f"{ctx}: footnotes without service but with rows: {fns}")
            for s in services:
                s["footnotes"] = fns
                s["cell"] = ci
                band["allocations"].append(s)
            for r in c["rows"]:
                row = build_row(r)
                if any(
                    row[k]
                    for k in (
                        "application_sr",
                        "condition_sr",
                        "regulation",
                        "standards",
                        "licensing",
                        "transfer",
                    )
                ):
                    row["cell"] = ci
                    row["services"] = [s["service"] for s in services]
                    band["applications"].append(row)
        bands.append(band)
    for a, b in pairwise(bands):
        if a["highHz"] != b["lowHz"]:
            warnings.append(f"gap/overlap: {a['label']} -> {b['label']}")
        if a["lowHz"] >= a["highHz"]:
            warnings.append(f"bad range {a['label']}")
    return bands, used_fn, warnings
