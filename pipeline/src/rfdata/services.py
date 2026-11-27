"""Service catalogue: explicit Cyrillic name -> ServiceId mapping (unknown name = error), groups and colours."""

from __future__ import annotations

from dataclasses import dataclass

from .models import GroupId


@dataclass(frozen=True)
class ServiceDef:
    cyrillic: str  # upper-case, look-alike letters normalised to Cyrillic
    id: str
    en: str
    group: GroupId


# Longest names first within a prefix family: the parser takes the first entry that is a prefix of the cell text.
SERVICE_DEFS: list[ServiceDef] = [
    ServiceDef("САТЕЛИТСКА СЛУЖБА ЕТАЛОНА ФРЕКВЕНЦИЈЕ И СИГНАЛА ТАЧНОГ ВРЕМЕНА", "standard-frequency-and-time-signal-satellite", "Standard frequency and time signal-satellite", "science"),
    ServiceDef("СЛУЖБА ЕТАЛОНА ФРЕКВЕНЦИЈЕ И СИГНАЛА ТАЧНОГ ВРЕМЕНА", "standard-frequency-and-time-signal", "Standard frequency and time signal", "science"),
    ServiceDef("СЛУЖБА МЕТЕОРОЛОШКИХ ПОМОЋНИХ СРЕДСТАВА", "meteorological-aids", "Meteorological aids", "science"),
    ServiceDef("ВАЗДУХОПЛОВНА МОБИЛНА-САТЕЛИТСКА", "aeronautical-mobile-satellite", "Aeronautical mobile-satellite", "mobile"),
    ServiceDef("ВАЗДУХОПЛОВНА МОБИЛНА", "aeronautical-mobile", "Aeronautical mobile", "mobile"),
    ServiceDef("ВАЗДУХОПЛОВНА РАДИОНАВИГАЦИЈСКА", "aeronautical-radionavigation", "Aeronautical radionavigation", "radiodetermination"),
    ServiceDef("ПОМОРСКА МОБИЛНА-САТЕЛИТСКА", "maritime-mobile-satellite", "Maritime mobile-satellite", "mobile"),
    ServiceDef("ПОМОРСКА МОБИЛНА", "maritime-mobile", "Maritime mobile", "mobile"),
    ServiceDef("ПОМОРСКА РАДИОНАВИГАЦИЈСКА", "maritime-radionavigation", "Maritime radionavigation", "radiodetermination"),
    ServiceDef("КОПНЕНА МОБИЛНА-САТЕЛИТСКА", "land-mobile-satellite", "Land mobile-satellite", "mobile"),
    ServiceDef("КОПНЕНА МОБИЛНА", "land-mobile", "Land mobile", "mobile"),
    ServiceDef("МОБИЛНА-САТЕЛИТСКА", "mobile-satellite", "Mobile-satellite", "mobile"),
    ServiceDef("МОБИЛНА", "mobile", "Mobile", "mobile"),
    ServiceDef("ФИКСНА-САТЕЛИТСКА", "fixed-satellite", "Fixed-satellite", "fixed"),
    ServiceDef("ФИКСНА", "fixed", "Fixed", "fixed"),
    ServiceDef("РАДИОНАВИГАЦИЈСКА-САТЕЛИТСКА", "radionavigation-satellite", "Radionavigation-satellite", "radiodetermination"),
    ServiceDef("РАДИО-НАВИГАЦИЈА", "radionavigation", "Radionavigation", "radiodetermination"),
    ServiceDef("РАДИОНАВИГАЦИЈСКА", "radionavigation", "Radionavigation", "radiodetermination"),
    ServiceDef("РАДИОЛОКАЦИЈСКА-САТЕЛИТСКА", "radiolocation-satellite", "Radiolocation-satellite", "radiodetermination"),
    ServiceDef("РАДИОЛОКАЦИЈСКА", "radiolocation", "Radiolocation", "radiodetermination"),
    ServiceDef("РАДИОДЕТЕРМИНАЦИЈСКА-САТЕЛИТСКА", "radiodetermination-satellite", "Radiodetermination-satellite", "radiodetermination"),
    ServiceDef("РАДИОДЕТЕРМИНАЦИЈСКА", "radiodetermination", "Radiodetermination", "radiodetermination"),
    ServiceDef("РАДИОАСТРОНОМСКА", "radio-astronomy", "Radio astronomy", "science"),
    ServiceDef("РАДИОДИФУЗНА-САТЕЛИТСКА", "broadcasting-satellite", "Broadcasting-satellite", "broadcasting"),
    ServiceDef("РАДИОДИФУЗНА", "broadcasting", "Broadcasting", "broadcasting"),
    ServiceDef("АМАТЕРСКА-САТЕЛИТСКА", "amateur-satellite", "Amateur-satellite", "amateur"),
    ServiceDef("АМАТЕРСКА", "amateur", "Amateur", "amateur"),
    ServiceDef("ИСТРАЖИВАЊЕ ЗЕМЉЕ САТЕЛИТОМ", "earth-exploration-satellite", "Earth exploration-satellite", "space"),
    ServiceDef("ИСТРАЖИВАЊЕ СВЕМИРА", "space-research", "Space research", "space"),
    ServiceDef("МЕЂУСАТЕЛИТСКА", "inter-satellite", "Inter-satellite", "space"),
    ServiceDef("МЕТЕОРОЛОШКА-САТЕЛИТСКА", "meteorological-satellite", "Meteorological-satellite", "space"),
    ServiceDef("ОПЕРАЦИЈЕ У СВЕМИРУ", "space-operation", "Space operation", "space"),
    ServiceDef("НИЈЕ НАМЕЊЕНО", "not-allocated", "Not allocated", "unallocated"),
]  # fmt: skip

# Wrapped service names that the cell parser must glue to the next line before matching.
INCOMPLETE_NAMES = {
    "СЛУЖБА МЕТЕОРОЛОШКИХ ПОМОЋНИХ",
    "СЛУЖБА ЕТАЛОНА ФРЕКВЕНЦИЈЕ И СИГНАЛА",
    "САТЕЛИТСКА СЛУЖБА ЕТАЛОНА",
    "САТЕЛИТСКА СЛУЖБА ЕТАЛОНА ФРЕКВЕНЦИЈЕ И СИГНАЛА",
    "СЛУЖБА ЕТАЛОНА",
}

GROUPS: dict[GroupId, tuple[str, str, str]] = {
    # id: (sr name, en name, colour). Colours tuned for a #000 background (>= 4.5:1 text contrast, tested).
    "fixed": ("Fiksna (+FSS)", "Fixed (+FSS)", "#6aa9ff"),
    "mobile": ("Mobilna (kopnena, pomorska, vazduhoplovna, +sat)", "Mobile (land, maritime, aero, +sat)", "#4cd08a"),
    "broadcasting": ("Radiodifuzna (+sat)", "Broadcasting (+sat)", "#ff7a90"),
    "amateur": ("Amaterska (+sat)", "Amateur (+sat)", "#ffb020"),
    "radiodetermination": ("Radiodeterminacija", "Radiodetermination", "#c08cf5"),
    "space": ("Svemirske nauke i operacije", "Space science / operation", "#2fd0e0"),
    "science": ("Pasivne službe, nauka, vreme", "Passive / science / time", "#b6c2a0"),
    "unallocated": ("Nenamenjeno / samo SRD", "Not allocated / SRD-only", "#8a93a0"),
}  # fmt: skip


def service_catalogue() -> dict[str, tuple[ServiceDef, str]]:
    """id -> (definition, sr name in Latin); iteration order = first appearance in SERVICE_DEFS."""
    from .text import cyr_to_lat

    out: dict[str, tuple[ServiceDef, str]] = {}
    for d in SERVICE_DEFS:
        out.setdefault(d.id, (d, cyr_to_lat(d.cyrillic).capitalize()))
    return out


# normalised qualifier key -> (sr, en); keys are produced by ratel.parse.QUALIFIERS
QUALIFIER_EN: dict[str, str] = {
    "earth-to-space": "Earth-to-space",
    "space-to-earth": "space-to-Earth",
    "space-to-space": "space-to-space",
    "active": "active",
    "passive": "passive",
    "deep-space": "deep space",
    "ground-to-air": "ground-to-air",
    "distress-and-calling-via-dsc": "distress and calling via DSC",
    "distress-and-calling": "distress and calling",
    "radiobeacons": "radiobeacons",
    "except-aeronautical-mobile-r": "except aeronautical mobile (R)",
    "except-aeronautical-mobile": "except aeronautical mobile",
    "except-maritime-mobile-satellite": "except maritime mobile-satellite",
    "R": "(R)",
    "OR": "(OR)",
}
