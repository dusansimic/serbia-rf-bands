"""Text normalisation: Cyrillic look-alike repair, sr-Cyrl -> sr-Latn transliteration, unit and frequency parsing."""

from __future__ import annotations

import html
import re
from decimal import Decimal

# Cyrillic letters that look like Latin ones; footnote ids and some words in the sources mix scripts.
CYR2LAT_LOOKALIKE = str.maketrans(
    {
        "А": "A",
        "В": "B",
        "С": "C",
        "Е": "E",
        "Н": "H",
        "К": "K",
        "М": "M",
        "О": "O",
        "Р": "P",
        "Т": "T",
        "Х": "X",
        "І": "I",
    }
)
LAT2CYR_LOOKALIKE = str.maketrans(
    {"A": "А", "B": "В", "C": "С", "E": "Е", "H": "Н", "K": "К", "M": "М", "O": "О", "P": "Р", "T": "Т", "X": "Х",
     "a": "а", "c": "с", "e": "е", "o": "о", "p": "р", "x": "х"}
)  # fmt: skip

_BASE = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ђ": "đ", "е": "e", "ж": "ž", "з": "z", "и": "i",
    "ј": "j", "к": "k", "л": "l", "м": "m", "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t",
    "ћ": "ć", "у": "u", "ф": "f", "х": "h", "ц": "c", "ч": "č", "ш": "š",
}  # fmt: skip
_DIGRAPH = {"љ": "lj", "њ": "nj", "џ": "dž"}


def cyr_to_lat(text: str) -> str:
    """Deterministic Serbian Cyrillic -> Latin transliteration (Vuk's alphabet).

    Љ/Њ/Џ become Lj/Nj/Dž, or LJ/NJ/DŽ when a neighbouring letter is also upper case (all-caps words).
    Latin letters, digits and punctuation pass through unchanged.
    """
    out: list[str] = []
    n = len(text)
    for i, ch in enumerate(text):
        low = ch.lower()
        upper = ch != low
        if low in _BASE:
            m = _BASE[low]
            out.append(m.upper() if upper else m)
        elif low in _DIGRAPH:
            m = _DIGRAPH[low]
            if not upper:
                out.append(m)
                continue
            prev_up = i > 0 and text[i - 1].isalpha() and text[i - 1].isupper()
            next_up = i + 1 < n and text[i + 1].isalpha() and text[i + 1].isupper()
            out.append(m.upper() if prev_up or next_up else m.capitalize())
        else:
            out.append(ch)
    return "".join(out)


def clean_space(text: str) -> str:
    return re.sub(r"[ \t\r\f\v]+", " ", text).strip()


def clean_en(text: str) -> str:
    """EFIS texts carry HTML entities and padded whitespace."""
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


UNIT = {"Hz": 10**0, "kHz": 10**3, "MHz": 10**6, "GHz": 10**9, "THz": 10**12}
RANGE_RE = re.compile(r"^([\d.]+)\s*(Hz|kHz|MHz|GHz|THz)\s*-\s*([\d.]+)\s*(Hz|kHz|MHz|GHz|THz)$")


def to_hz(num: str, unit: str) -> int:
    value = Decimal(num) * UNIT[unit]
    if value != value.to_integral_value():
        raise ValueError(f"non-integer Hz: {num} {unit}")
    return int(value)


def parse_range(label: str) -> tuple[int, int]:
    """'28000 kHz - 29.7 MHz' -> (28_000_000, 29_700_000); units may differ between the two ends."""
    m = RANGE_RE.match(label.strip())
    if not m:
        raise ValueError(f"unparsable range label {label!r}")
    return to_hz(m.group(1), m.group(2)), to_hz(m.group(3), m.group(4))


def mhz(value: str | float) -> int:
    """MHz (as decimal string or float) -> exact integer Hz, rounding away float noise."""
    return int((Decimal(str(value)) * 10**6).to_integral_value())


def fmt_mhz(hz: int) -> str:
    s = f"{hz / 1e6:.4f}".rstrip("0").rstrip(".")
    return s
