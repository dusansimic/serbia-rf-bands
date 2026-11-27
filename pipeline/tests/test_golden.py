"""Golden tests: the 15 spot-checked RATEL rows, channel values from SRS documents, regulation flags."""

from __future__ import annotations

from itertools import pairwise
from typing import Any

import pytest


def services(row: dict[str, Any]) -> list[tuple[str, bool]]:
    return [(a["service"], a["primary"]) for a in row["allocations"]]


def all_footnotes(row: dict[str, Any]) -> set[str]:
    return set(row.get("footnotes", [])) | {f for a in row["allocations"] for f in a.get("footnotes", [])}


K, M, G = 10**3, 10**6, 10**9

# (low, high, label, [(service, primary)], footnotes that must be present, ham band id)
GOLDEN_ROWS = [
    (0, 8_300, "0 Hz - 8.3 kHz", [("not-allocated", True)], {"5.53", "5.54"}, None),
    (14 * K, 19_950, "14 kHz - 19.95 kHz", [("fixed", True), ("maritime-mobile", True)], {"5.56", "5.57", "SRB1", "SRB76"}, None),
    (1810 * K, 1850 * K, "1810 kHz - 1850 kHz", [("amateur", True)], {"5.100"}, "160m"),
    (1850 * K, 2000 * K, "1850 kHz - 2000 kHz", [("fixed", True), ("mobile", True), ("amateur", False)], {"5.103", "5.92", "SRB76"}, "160m"),
    (3500 * K, 3800 * K, "3500 kHz - 3800 kHz", [("fixed", True), ("mobile", True), ("amateur", True)], {"5.92", "SRB78"}, "80m"),
    (7000 * K, 7100 * K, "7000 kHz - 7100 kHz", [("amateur-satellite", True), ("amateur", True)], set(), "40m"),
    (7100 * K, 7200 * K, "7100 kHz - 7200 kHz", [("amateur", True)], set(), "40m"),
    (144 * M, 146 * M, "144 MHz - 146 MHz", [("amateur-satellite", True), ("amateur", True)], set(), "2m"),
    (420 * M, 430 * M, "420 MHz - 430 MHz", [("mobile", True)], {"SRB14"}, None),
    (430 * M, 432 * M, "430 MHz - 432 MHz", [("radiolocation", True), ("amateur", True), ("fixed", True), ("mobile", True)], {"5.275", "ECA12", "SRB19", "SRB20", "SRB28", "SRB76"}, "70cm"),
    (432 * M, 433_050_000, "432 MHz - 433.05 MHz", [("radiolocation", True), ("amateur", True), ("earth-exploration-satellite", False)], {"5.279A", "ECA12", "SRB76"}, "70cm"),
    (470 * M, 694 * M, "470 MHz - 694 MHz", [("broadcasting", True), ("land-mobile", False)], {"SRB33", "SRB34", "SRB34AA", "5.296", "5.149", "SRB38A"}, None),
    (925 * M, 942 * M, "925 MHz - 942 MHz", [("fixed", True), ("mobile", True)], {"SRB38", "SRB38B", "5.317A", "ECA13", "SRB14"}, None),
    (5925 * M, 6700 * M, "5925 MHz - 6700 MHz", [("fixed", True), ("mobile", True), ("fixed-satellite", True), ("earth-exploration-satellite", False)], {"SRB52", "SRB89", "5.149", "5.440"}, None),
    (14 * G, 14_250_000_000, "14 GHz - 14.25 GHz", [("fixed-satellite", True), ("mobile-satellite", False), ("space-research", False)], {"5.457A", "5.504A", "SRB90"}, None),
]  # fmt: skip


@pytest.mark.parametrize(
    ("low", "high", "label", "svcs", "fns", "ham_band"), GOLDEN_ROWS, ids=[g[2] for g in GOLDEN_ROWS]
)
def test_ratel_row(
    rows: dict[str, Any],
    low: int,
    high: int,
    label: str,
    svcs: list[tuple[str, bool]],
    fns: set[str],
    ham_band: str | None,
) -> None:
    row = rows[f"{low}-{high}"]
    assert row["label"] == label
    assert (row["lowHz"], row["highHz"]) == (low, high)
    assert services(row) == svcs
    assert fns <= all_footnotes(row)
    assert row.get("hamBandId") == ham_band
    assert row.get("ham", False) == (ham_band is not None)
    assert row["prov"][0]["source"] == "ratel-t1"


def test_row_applications_2m(rows: dict[str, Any]) -> None:
    apps = rows[f"{144 * M}-{146 * M}"]["applications"]
    assert [a["application"]["sr"] for a in apps][:2] == ["Amaterska-satelitska", "Amaterska"]
    assert apps[0]["licensing"] == ["PZ"]


def test_amendment_footnotes(footnotes: dict[str, Any]) -> None:
    for fid in ("SRB34AA", "SRB89", "SRB90", "SRB38", "SRB38B"):
        assert footnotes[fid]["text"]["sr"], fid
    assert footnotes["SRB34AA"]["prov"][0]["source"] == "ratel-am-31"
    assert footnotes["SRB38B"]["prov"][0]["source"] == "ratel-am-76"
    assert "Предстоји" not in footnotes["5.149"]["text"]["sr"]
    assert footnotes["SRB74B"]["text"] == {}


def test_5149_band_list_sorted(footnotes: dict[str, Any]) -> None:
    text = footnotes["5.149"]["text"]["sr"]
    assert (
        text.index("13360–13410 kHz")
        < text.index("37.5–38.25 MHz")
        < text.index("94.1–100 GHz")
        < text.index("252–275 GHz")
    )


# ---------------------------------------------------------------- channels


def test_70cm_edges(channels: dict[str, Any]) -> None:
    ch = channels["70cm"]
    assert len(ch["file"]["channels"]) == 801
    u0, u800 = ch["U0"], ch["U800"]
    assert u0["freqHz"] == 430_000_000
    assert u800["freqHz"] == 440_000_000
    assert u0["designator"] == "U0" and "legacy" not in u0  # zero-padded IARU form: the web search strips leading zeros
    assert u800["designator"] == "U800"


def test_ru368(channels: dict[str, Any]) -> None:
    c = channels["70cm"]["U368"]
    assert c["designator"] == "RU368"
    assert c["kind"] == "repeater"
    assert c["freqHz"] == 434_600_000
    assert c["inputHz"] == 433_000_000
    assert c["shiftHz"] == -1_600_000
    assert "RU0" in c["legacy"]  # pre-2025 SRS name
    assert c.get("withinRegulation", True) is True
    assert c["ctcssHz"] == 123.0


def test_rv48(channels: dict[str, Any]) -> None:
    c = channels["2m"]["RV48"]
    assert c["freqHz"] == 145_600_000
    assert c["inputHz"] == 145_000_000
    assert c["shiftHz"] == -600_000
    assert "R0" in c["legacy"]
    assert c["prov"][0]["source"] == "srs-rpt-2025"


def test_v40_calling_is_derived(channels: dict[str, Any]) -> None:
    c = channels["2m"]["V40"]
    assert c["freqHz"] == 145_500_000
    assert "S20" in c["legacy"]
    assert c["prov"][0]["kind"] == "derived"
    assert c["usage"]["en"] == "FM calling"


def test_ru684_outside_regulation(channels: dict[str, Any]) -> None:
    c = channels["70cm"]["U684"]
    assert c["designator"] == "RU684"
    assert c["withinRegulation"] is False
    assert c["freqHz"] == 438_550_000
    assert c["inputHz"] == 430_950_000
    assert channels["70cm"]["U688"]["withinRegulation"] is False
    assert channels["70cm"]["U689"]["withinRegulation"] is False


def test_outside_range_count_70cm(channels: dict[str, Any]) -> None:
    outs = [
        c
        for c in channels["70cm"]["file"]["channels"]
        if c["kind"] == "repeater" and "inputHz" in c and not c.get("withinRegulation", True)
    ]
    assert len(outs) == 24


def test_grey_repeaters_unavailable(channels: dict[str, Any]) -> None:
    for n in range(756, 768):
        assert channels["70cm"][f"U{n}"]["status"] == "unavailable"


def test_channel_files_exist_for_five_bands(channels: dict[str, Any]) -> None:
    assert set(channels) == {"2m", "70cm", "23cm", "10m", "6m"}
    assert channels["23cm"]["RM0"]["freqHz"] == 1_297_000_000
    assert channels["23cm"]["RM0"]["shiftHz"] == -6_000_000
    assert channels["10m"]["RH1"]["freqHz"] == 29_620_000
    assert channels["10m"]["RH1"]["inputHz"] == 29_520_000
    assert channels["6m"]["F51"]["freqHz"] == 51_510_000


# ---------------------------------------------------------------- ham bands


def test_ham_bands(bands: dict[str, Any]) -> None:
    assert len(bands) == 26
    assert bands["2m"]["classes"] == ["A", "B", "C"]
    assert bands["20m"]["classes"] == ["A", "B"]
    assert bands["6m"]["classes"] == ["A"]
    assert bands["80m"]["classes"] == ["A", "B", "C"]
    r = bands["2m"]["rights"][0]
    assert r["classes"]["A"] == {"maxPowerW": 1500.0, "powerRef": "PEP"}
    assert r["classes"]["B"]["maxPowerW"] == 75.0
    assert bands["2m"]["channelCount"] == 55 and bands["70cm"]["channelCount"] == 801
    assert bands["40m"]["channelsRef"] is None if "channelsRef" in bands["40m"] else True


def test_70cm_segments_follow_prilog7(bands: dict[str, Any]) -> None:
    segs = bands["70cm"]["segments"]
    assert segs[0]["lowHz"] == 430_000_000
    assert segs[-1]["highHz"] == 440_000_000
    srcs = {s["prov"][0]["source"] for s in segs}
    assert srcs == {"srs-p7-uhf", "srs-uhf-bandplan"}
    # contiguous tiling of the band
    for a, b in pairwise(segs):
        assert a["highHz"] == b["lowHz"], (a["id"], b["id"])


def test_override_removed_ghost_application(rows: dict[str, Any]) -> None:
    row = rows[f"{1452 * M}-{1492 * M}"]
    assert len(row["applications"]) == 3  # parsed 4: the "revised in Constanta" spill is deleted
    assert row["applications"][0]["regulation"] == ["Maastricht 2002 Special Arrangement, as revised in Constanta"]
