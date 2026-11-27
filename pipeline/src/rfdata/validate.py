"""`rfdata validate`: invariants over the emitted data (hard errors) and pipeline/report.md (warnings, counts)."""

from __future__ import annotations

import datetime as dt
import json
from collections import Counter
from itertools import pairwise
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from . import DATA_VERSION, paths
from .decades import decades_of
from .models import (
    AllocationFile,
    ChannelFile,
    FootnoteFile,
    HamBandsFile,
    Manifest,
    OverviewFile,
    SearchFile,
)
from .services import service_catalogue
from .yamlio import load_manual

MAX_TOTAL_BYTES = 1_500_000
TOP_HZ = 3_000 * 10**9
EXPECTED_ROWS = 583


def _load(root: Path, rel: str, model: Any) -> Any:
    try:
        return model.model_validate_json((root / rel).read_text(encoding="utf-8"))
    except (ValidationError, FileNotFoundError) as exc:
        raise ValueError(f"{rel}: {exc}") from exc


def _collect_sources(obj: Any, acc: Counter[str]) -> None:
    if isinstance(obj, dict):
        if "source" in obj and "kind" in obj and isinstance(obj["source"], str) and "prov" not in obj:
            acc[obj["source"]] += 1
        for v in obj.values():
            _collect_sources(v, acc)
    elif isinstance(obj, list):
        for v in obj:
            _collect_sources(v, acc)


def check_all(root: Path) -> tuple[list[str], list[str], dict[str, Any]]:
    """-> (errors, warnings, facts for the report)"""
    errors: list[str] = []
    warnings: list[str] = []
    facts: dict[str, Any] = {}

    try:
        manifest: Manifest = _load(root, "manifest.json", Manifest)
        overview: OverviewFile = _load(root, "overview.json", OverviewFile)
        search: SearchFile = _load(root, "search.json", SearchFile)
        ham: HamBandsFile = _load(root, "ham/bands.json", HamBandsFile)
        fn_files = {k: _load(root, ref.file, FootnoteFile) for k, ref in manifest.files.footnotes.items()}
        channel_files = {b: _load(root, ref.file, ChannelFile) for b, ref in manifest.files.channels.items()}
        alloc = {d.id: _load(root, d.file, AllocationFile) for d in manifest.decades}
    except ValueError as exc:
        return [f"schema: {exc}"], warnings, facts

    # --- size
    total = sum(p.stat().st_size for p in root.rglob("*.json"))
    facts["total_bytes"] = total
    if total > MAX_TOTAL_BYTES:
        errors.append(f"total data size {total} B exceeds {MAX_TOTAL_BYTES} B")

    # --- allocation rows: sorted, contiguous, no overlap, full coverage
    rows = overview.ranges
    facts["rows"] = len(rows)
    if rows[0][0] != 0:
        errors.append(f"first row starts at {rows[0][0]} Hz, expected 0")
    if rows[-1][1] != TOP_HZ:
        errors.append(f"last row ends at {rows[-1][1]} Hz, expected {TOP_HZ}")
    for a, b in pairwise(rows):
        if a[1] != b[0]:
            errors.append(f"rows not contiguous: ... {a[0]}-{a[1]} then {b[0]}-{b[1]}")
    if any(r[0] >= r[1] for r in rows):
        errors.append("a row has low >= high")
    if len(rows) != EXPECTED_ROWS:
        warnings.append(f"{len(rows)} allocation rows (expected {EXPECTED_ROWS}; the upstream table may have changed)")

    # --- decade chunks
    by_id: dict[str, Any] = {}
    chunk_seen: Counter[str] = Counter()
    for d in manifest.decades:
        f = alloc[d.id]
        if len(f.ranges) != d.count:
            errors.append(f"decade {d.id}: manifest count {d.count} != {len(f.ranges)}")
        for r in f.ranges:
            if not (r.low_hz < d.high_hz and r.high_hz > d.low_hz):
                errors.append(f"decade {d.id} contains foreign row {r.id}")
            chunk_seen[r.id] += 1
            by_id[r.id] = r
    for r in rows:
        rid = f"{r[0]}-{r[1]}"
        want = len(decades_of(r[0], r[1]))
        if chunk_seen[rid] != want:
            errors.append(f"row {rid} appears in {chunk_seen[rid]} decade chunks, expected {want}")
    facts["straddlers"] = sorted(rid for rid, n in chunk_seen.items() if n > 1)

    # --- services and footnotes
    cat = service_catalogue()
    km = load_manual("known-missing.yaml").get("footnotes", {})
    fn_all = {nid: fn for f in fn_files.values() for nid, fn in f.footnotes.items()}
    unresolved: set[str] = set()
    used_services: Counter[str] = Counter()
    for r in by_id.values():
        refs = list(r.footnotes)
        for a in r.allocations:
            used_services[a.service] += 1
            if a.service not in cat or a.service not in manifest.services:
                errors.append(f"row {r.label}: unknown service {a.service}")
            refs += a.footnotes
        for nid in refs:
            fn = fn_all.get(nid)
            if fn is None:
                (warnings if nid in km else errors).append(
                    f"row {r.label}: footnote {nid} does not resolve" + (" (known-missing)" if nid in km else "")
                )
                unresolved.add(nid)
            elif fn.text.sr is None and fn.text.en is None and nid not in km:
                errors.append(f"footnote {nid} has no text and is not in known-missing.yaml")
        for app in r.applications:
            for s in app.services:
                if s not in cat:
                    errors.append(f"row {r.label}: application service {s} unknown")
    facts["footnote_counts"] = {k: len(f.footnotes) for k, f in fn_files.items()}
    facts["footnote_text"] = {
        k: {
            "sr": sum(1 for x in f.footnotes.values() if x.text.sr),
            "en": sum(1 for x in f.footnotes.values() if x.text.en),
            "retired": sum(1 for x in f.footnotes.values() if x.retired),
        }
        for k, f in fn_files.items()
    }
    facts["services_used"] = dict(used_services)

    # --- ham bands inside amateur rows
    amateur_rows = [r for r in by_id.values() if r.ham]
    amateur_rows.sort(key=lambda r: r.low_hz)
    for b in ham.bands:
        cursor = b.low_hz
        for r in amateur_rows:
            if r.high_hz <= cursor or r.low_hz >= b.high_hz:
                continue
            if r.low_hz > cursor:
                break
            cursor = max(cursor, r.high_hz)
        if cursor < b.high_hz:
            warnings.append(
                f"ham band {b.id} ({b.low_hz}-{b.high_hz} Hz) is not fully covered by allocation rows with an amateur service (uncovered from {cursor} Hz)"
            )
        for rt in b.rights:
            if rt.low_hz < b.low_hz or rt.high_hz > b.high_hz:
                errors.append(f"band {b.id}: rights outside the band")
        for s in b.segments:
            if s.low_hz < b.low_hz or s.high_hz > b.high_hz:
                warnings.append(f"band {b.id}: segment {s.id} extends outside the band")
        if not b.range_ids:
            warnings.append(f"band {b.id}: no allocation row with an amateur service overlaps it")
    facts["ham_bands"] = len(ham.bands)
    if len(ham.bands) != 26:
        warnings.append(f"{len(ham.bands)} ham bands (expected 26)")

    # --- channels
    band_ids = {b.id for b in ham.bands}
    for band_id, cf in channel_files.items():
        if band_id not in band_ids:
            errors.append(f"channel file for unknown band {band_id}")
            continue
        band = next(b for b in ham.bands if b.id == band_id)
        seg_ids = {s.id for s in band.segments}
        names: Counter[str] = Counter()
        ids: Counter[str] = Counter()
        for c in cf.channels:
            names[c.designator] += 1
            ids[c.id] += 1
            if not band.low_hz <= c.freq_hz <= band.high_hz:
                errors.append(f"{band_id} {c.id}: {c.freq_hz} Hz outside the band")
            if c.input_hz is not None:
                if c.shift_hz is None or c.input_hz != c.freq_hz + c.shift_hz:
                    errors.append(f"{band_id} {c.id}: inputHz != freqHz + shiftHz")
                if not band.low_hz <= c.input_hz <= band.high_hz:
                    errors.append(f"{band_id} {c.id}: input {c.input_hz} Hz outside the band")
                if c.input_hz % cf.raster_hz:
                    errors.append(f"{band_id} {c.id}: input not on the {cf.raster_hz} Hz raster")
            elif c.shift_hz is not None:
                errors.append(f"{band_id} {c.id}: shiftHz without inputHz")
            if c.freq_hz % cf.raster_hz:
                errors.append(f"{band_id} {c.id}: {c.freq_hz} Hz not on the {cf.raster_hz} Hz raster")
            if c.segment_id is not None and c.segment_id not in seg_ids:
                errors.append(f"{band_id} {c.id}: unknown segment {c.segment_id}")
        errors += [f"{band_id}: duplicate designator {n}" for n, k in names.items() if k > 1]
        errors += [f"{band_id}: duplicate channel id {n}" for n, k in ids.items() if k > 1]
        if band.channel_count != len(cf.channels) or band.channels_ref != f"ham/channels/{band_id}.json":
            errors.append(f"band {band_id}: channelsRef/channelCount do not match the channel file")
    facts["channels"] = {b: len(f.channels) for b, f in channel_files.items()}
    facts["outside_regulation"] = {
        b: sorted(
            c.designator
            for c in f.channels
            if not c.within_regulation and c.kind == "repeater" and c.input_hz is not None
        )
        for b, f in channel_files.items()
    }

    # --- search index references
    chan_freqs = {(b, c.freq_hz) for b, f in channel_files.items() for c in f.channels}
    for key, kind, sb, sf in search.entries:
        if sb not in band_ids:
            errors.append(f"search entry {key}: unknown band {sb}")
        elif kind != "band" and (sb, sf) not in chan_freqs:
            errors.append(f"search entry {key}: no channel at {sf} Hz in {sb}")

    # --- provenance sources
    cited: Counter[str] = Counter()
    for p in root.rglob("*.json"):
        if p.name == "manifest.json":
            continue
        _collect_sources(json.loads(p.read_text(encoding="utf-8")), cited)
    for sid in cited:
        if sid not in manifest.sources:
            errors.append(f"provenance cites unknown source {sid}")
    for sid in manifest.sources:
        if sid not in cited:
            warnings.append(f"source {sid} is in sources.toml but cited by no datum")
    facts["source_citations"] = dict(cited)

    # --- suspicious rows
    sus: list[str] = []
    for r in by_id.values():
        for app in r.applications:
            t = app.application.sr or ""
            if t and (t[0].islower() or t.endswith(("-", ",", "("))):
                sus.append(f"{r.label}: application text looks cut: {t[:60]!r}")
            if len(app.condition.sr or "") > 400 if app.condition else False:
                sus.append(f"{r.label}: very long condition ({len(app.condition.sr or '')} chars)")
            if not t and not app.condition:
                sus.append(f"{r.label}: application with no text (regulation/licensing only)")
    facts["suspicious"] = sus
    return errors, warnings, facts


def write_report(errors: list[str], warnings: list[str], facts: dict[str, Any], info: dict[str, Any]) -> None:
    sizes: dict[str, int] = info.get("sizes", {})
    L: list[str] = []
    L.append("# rfdata build report")
    L.append("")
    L.append(
        f"Generated {dt.date.today().isoformat()} by `rfdata validate` (data v{DATA_VERSION}). This file is regenerated on every run."
    )
    L.append("")
    L.append(
        f"**Result: {'FAILED, ' + str(len(errors)) + ' error(s)' if errors else 'all invariants pass'}**, {len(warnings) + len(info.get('warnings', []))} warning(s)."
    )
    L.append("")
    if errors:
        L.append("## Errors")
        L += [f"- {e}" for e in errors]
        L.append("")
    L.append("## Counts")
    L.append("")
    L.append(f"- RATEL allocation rows: **{facts.get('rows')}** (decade chunks: {info['stats']['decade_counts']})")
    L.append(
        f"- Rows duplicated into two decade chunks (straddlers): {len(facts.get('straddlers', []))}: {', '.join(facts.get('straddlers', []))}"
    )
    L.append(f"- Footnotes: {facts.get('footnote_counts')}; with text {facts.get('footnote_text')}")
    L.append(f"- Ham bands: {facts.get('ham_bands')}; channels: {facts.get('channels')}")
    L.append(f"- Total data size: {facts.get('total_bytes', 0) / 1024:.0f} KiB raw (budget 1.5 MB)")
    L.append("")
    L.append("| file | bytes |")
    L.append("|---|---:|")
    for name, n in sorted(sizes.items()):
        L.append(f"| {name} | {n} |")
    L.append("")
    L.append("## Source precedence conflicts resolved")
    L.append("")
    L.append(
        "Precedence: RATEL regulations > SRS Prilog 7 > SRS repeater rules > SRS band plans (HF 2016, V/U/SHF 2020) > IARU R1 (gap filler)."
    )
    L.append("")
    conflicts = info.get("conflicts", [])
    L += [f"- {c}" for c in conflicts] or ["- none"]
    L.append("")
    L.append("### Repeater channels outside the RATEL ranges (flag `withinRegulation: false`)")
    L.append("")
    for b, des in facts.get("outside_regulation", {}).items():
        if des:
            L.append(f"- {b}: {len(des)}: {', '.join(des)}")
    L.append("")
    L.append("## Manual data applied")
    L.append("")
    L += [f"- override: {o}" for o in info.get("overrides_applied", [])] or ["- no overrides"]
    L += [f"- known-missing footnote {k}" for k in info.get("known_missing", [])]
    L.append("")
    L.append("## Warnings")
    L.append("")
    allw = info.get("warnings", []) + warnings
    L += [f"- {w}" for w in allw] or ["- none"]
    L.append("")
    L.append("## Suspicious rows (heuristic; review against the source page)")
    L.append("")
    sus = facts.get("suspicious", [])
    L += [f"- {s}" for s in sus[:60]] or ["- none"]
    if len(sus) > 60:
        L.append(f"- ... and {len(sus) - 60} more")
    L.append("")
    L.append("## Not allocated to the amateur service in Serbia (present in IARU plans)")
    L.append("")
    L += [f"- {x}" for x in info.get("not_allocated", [])]
    L.append("")
    L.append("## Provenance citations per source")
    L.append("")
    for sid, n in sorted(facts.get("source_citations", {}).items()):
        L.append(f"- {sid}: {n}")
    L.append("")
    paths.REPORT_MD.write_text("\n".join(L), encoding="utf-8")


def run_validate() -> list[str]:
    root = paths.out_dir(DATA_VERSION)
    info_path = paths.EXTRACT_DIR / "build_info.json"
    info: dict[str, Any] = (
        json.loads(info_path.read_text(encoding="utf-8"))
        if info_path.exists()
        else {"warnings": [], "stats": {"decade_counts": {}}}
    )
    errors, warnings, facts = check_all(root)
    write_report(errors, warnings, facts, info)
    return errors
