"""The emitted data must satisfy every validation invariant (same checks as `rfdata validate`)."""

from __future__ import annotations

from pathlib import Path

from rfdata.validate import check_all


def test_invariants_hold(data_root: Path) -> None:
    errors, warnings, facts = check_all(data_root)
    assert errors == []
    assert facts["rows"] == 583
    assert facts["total_bytes"] <= 1_500_000
    assert len(facts["straddlers"]) == 7
    assert all("not fully covered" in w for w in warnings)


def test_data_contiguous_and_complete(data_root: Path, manifest: dict) -> None:  # type: ignore[type-arg]
    assert manifest["dataVersion"] == "1"
    assert manifest["decades"][0]["id"] == "vlf"
    assert manifest["decades"][-1]["highHz"] == 3_000 * 10**9
    assert set(manifest["sources"]) >= {"ratel-t1", "srs-p7-uhf", "efis"}
    assert set(manifest["licensing"]) == {"PZ", "JN", "PN", "OO"}
