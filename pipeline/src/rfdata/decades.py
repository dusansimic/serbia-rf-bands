"""Decade chunking of the spectrum (VLF .. THF)."""

from __future__ import annotations

from dataclasses import dataclass

from .models import DecadeId, Text

K, M, G = 10**3, 10**6, 10**9


@dataclass(frozen=True)
class Decade:
    id: DecadeId
    name: Text
    low_hz: int
    high_hz: int


# VLF starts at 0 Hz so that the 0-8.3 kHz row (below the formal 3 kHz limit) lands in VLF.
DECADES: list[Decade] = [
    Decade("vlf", Text(sr="Veoma niske frekvencije (VLF)", en="Very low frequency (VLF)"), 0, 30 * K),
    Decade("lf", Text(sr="Niske frekvencije (LF)", en="Low frequency (LF)"), 30 * K, 300 * K),
    Decade("mf", Text(sr="Srednje frekvencije (MF)", en="Medium frequency (MF)"), 300 * K, 3 * M),
    Decade("hf", Text(sr="Visoke frekvencije (HF)", en="High frequency (HF)"), 3 * M, 30 * M),
    Decade("vhf", Text(sr="Veoma visoke frekvencije (VHF)", en="Very high frequency (VHF)"), 30 * M, 300 * M),
    Decade("uhf", Text(sr="Ultra visoke frekvencije (UHF)", en="Ultra high frequency (UHF)"), 300 * M, 3 * G),
    Decade("shf", Text(sr="Super visoke frekvencije (SHF)", en="Super high frequency (SHF)"), 3 * G, 30 * G),
    Decade("ehf", Text(sr="Ekstremno visoke frekvencije (EHF)", en="Extremely high frequency (EHF)"), 30 * G, 300 * G),
    Decade("thf", Text(sr="Tremendno visoke frekvencije (THF)", en="Tremendously high frequency (THF)"), 300 * G, 3000 * G),
]  # fmt: skip


def decades_of(low_hz: int, high_hz: int) -> list[Decade]:
    """Decades a range overlaps (straddling rows belong to both)."""
    return [d for d in DECADES if low_hz < d.high_hz and high_hz > d.low_hz]
