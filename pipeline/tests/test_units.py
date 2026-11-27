"""Unit tests for text helpers, decade chunking, the service table and the data contract."""

from __future__ import annotations

import json

import pytest

from rfdata import paths
from rfdata.decades import DECADES, decades_of
from rfdata.models import SCHEMA_FILES
from rfdata.ratel.parse import ParseError, build_alloc_cell, parse_service
from rfdata.services import GROUPS, SERVICE_DEFS, service_catalogue
from rfdata.text import cyr_to_lat, mhz, parse_range


def test_transliteration() -> None:
    assert cyr_to_lat("Приликом доделе фреквенције") == "Prilikom dodele frekvencije"
    assert cyr_to_lat("Љубав њега џак") == "Ljubav njega džak"
    assert cyr_to_lat("ЉУБАВ ЊЕГОШ") == "LJUBAV NJEGOŠ"
    assert cyr_to_lat("ђ Ђ ћ Ћ ч Ч ш Ш ж Ж") == "đ Đ ć Ć č Č š Š ž Ž"
    assert cyr_to_lat("IMT 5.149 (WRC-12)") == "IMT 5.149 (WRC-12)"


def test_units_normalised_to_integer_hz() -> None:
    assert parse_range("28000 kHz - 29.7 MHz") == (28_000_000, 29_700_000)
    assert parse_range("0 Hz - 8.3 kHz") == (0, 8_300)
    assert parse_range("275 GHz - 3000 GHz") == (275 * 10**9, 3 * 10**12)
    assert mhz(145.6125) == 145_612_500
    with pytest.raises(ValueError):
        parse_range("1 Hz 2 Hz")


def test_decade_chunking() -> None:
    assert [d.id for d in DECADES] == ["vlf", "lf", "mf", "hf", "vhf", "uhf", "shf", "ehf", "thf"]
    assert [d.id for d in decades_of(0, 8_300)] == ["vlf"]
    assert [d.id for d in decades_of(2_850_000, 3_025_000)] == ["mf", "hf"]  # MF/HF straddler
    assert [d.id for d in decades_of(7_000_000, 7_100_000)] == ["hf"]
    assert [d.id for d in decades_of(275 * 10**9, 3 * 10**12)] == ["ehf", "thf"]
    assert decades_of(30 * 10**6, 31 * 10**6)[0].id == "vhf"


def test_service_table_is_explicit() -> None:
    assert parse_service("АМАТЕРСКА-САТЕЛИТСКА")["service"] == "amateur-satellite"  # type: ignore[index]
    s = parse_service("Мобилна изузев ваздухопловне мобилне (R)")
    assert s is not None and s["service"] == "mobile" and s["primary"] is False
    assert parse_service("ФИКСНА")["primary"] is True  # type: ignore[index]
    assert parse_service("НЕПОЗНАТА СЛУЖБА") is None
    with pytest.raises(ParseError):
        build_alloc_cell([{"text": "НЕПОЗНАТА СЛУЖБА", "bold": True}], "test")
    assert len({d.id for d in SERVICE_DEFS}) == len(service_catalogue())


def _luminance(hex_color: str) -> float:
    rgb = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


@pytest.mark.parametrize("group", list(GROUPS))
def test_group_colours_have_contrast_on_black(group: str) -> None:
    colour = GROUPS[group][2]  # type: ignore[index]
    assert (_luminance(colour) + 0.05) / 0.05 >= 4.5  # text of that colour on #000 and black text on a chip of it


def test_every_group_used_by_a_service() -> None:
    used = {d.group for d in SERVICE_DEFS}
    assert used == set(GROUPS)


def test_schema_files_exported() -> None:
    assert set(SCHEMA_FILES) == {
        "manifest",
        "overview",
        "search",
        "alloc",
        "footnotes",
        "ham-bands",
        "channels",
        "contract",
    }
    for name in SCHEMA_FILES:
        schema = json.loads((paths.SCHEMA_DIR / f"{name}.schema.json").read_text(encoding="utf-8"))
        assert schema.get("$defs") or schema.get("properties")
    contract = json.loads((paths.SCHEMA_DIR / "contract.schema.json").read_text(encoding="utf-8"))
    assert "Channel" in contract["$defs"] and "AllocationRange" in contract["$defs"]


def test_schema_is_typescript_friendly() -> None:
    text = (paths.SCHEMA_DIR / "contract.schema.json").read_text(encoding="utf-8")
    assert "prefixItems" not in text  # json-schema-to-typescript needs draft-07 tuples
    assert '"null"' not in text  # optional fields are omitted from the data, never null


def test_row_overrides_set_and_delete() -> None:
    from rfdata.build import BuildError, apply_row_overrides

    bands = [
        {
            "id": "1-2",
            "applications": [{"regulation": ["a"]}, {"regulation": ["ghost"]}],
            "allocations": [{"primary": True}],
        }
    ]
    log: list[str] = []
    apply_row_overrides(
        bands,
        [
            {"id": "1-2", "application": 1, "delete": True},
            {"id": "1-2", "application": 0, "set": {"regulation": ["fixed"]}},
            {"id": "1-2", "allocation": 0, "set": {"primary": False}},
        ],
        log,
    )
    assert bands[0]["applications"] == [{"regulation": ["fixed"]}]
    assert bands[0]["allocations"] == [{"primary": False}]
    assert len(log) == 3
    with pytest.raises(BuildError):
        apply_row_overrides(bands, [{"id": "9-9", "set": {}}], log)
