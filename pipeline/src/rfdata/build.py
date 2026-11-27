"""`rfdata build`: intermediate JSON + manual YAML -> contract models -> static JSON files and JSON Schema."""

from __future__ import annotations

import datetime as dt
import json
import os
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, cast

from . import DATA_VERSION, paths
from .decades import DECADES, decades_of
from .extract import read_extract
from .ham import HamData, build_ham
from .models import (
    SCHEMA_FILES,
    Allocation,
    AllocationFile,
    AllocationRange,
    Application,
    ChunkFiles,
    ChunkRef,
    DecadeInfo,
    Footnote,
    FootnoteFile,
    FootnoteKind,
    GroupId,
    GroupInfo,
    HamBandsFile,
    LicensingCode,
    Manifest,
    Model,
    OverviewFile,
    Prov,
    SearchFile,
    ServiceInfo,
    SourceInfo,
    Text,
    TextOpt,
)
from .services import GROUPS, QUALIFIER_EN, service_catalogue
from .sources import load_sources
from .text import CYR2LAT_LOOKALIKE, clean_en, cyr_to_lat
from .yamlio import load_manual

LICENSING_TEXT: dict[str, Text] = {
    "PZ": Text(sr="Pojedinačna dozvola na zahtev", en="Individual licence on request"),
    "JN": Text(sr="Pojedinačna dozvola, javni tender", en="Individual licence, public tender"),
    "PN": Text(sr="Posebna namena", en="Special purpose"),
    "OO": Text(sr="Opšte ovlašćenje", en="General authorisation"),
}
HAM_SERVICES = {"amateur", "amateur-satellite"}


class BuildError(RuntimeError):
    pass


@dataclass
class BuildResult:
    files: dict[str, Model] = field(default_factory=dict)  # relative path -> model
    warnings: list[str] = field(default_factory=list)
    conflicts: list[str] = field(default_factory=list)
    stats: dict[str, Any] = field(default_factory=dict)
    ham: HamData | None = None
    not_allocated: list[str] = field(default_factory=list)
    known_missing: list[str] = field(default_factory=list)
    overrides_applied: list[str] = field(default_factory=list)


# ---------------------------------------------------------------- text helpers


def ident(token: str) -> str:
    """Regulation / standard column entries: identifiers are Latin (fix look-alikes); real Cyrillic text is transliterated."""
    fixed = token.translate(CYR2LAT_LOOKALIKE)
    if re.search("[Ѐ-ӿ]", fixed):
        return cyr_to_lat(token)
    return fixed


def sr(text: str | None) -> TextOpt | None:
    return TextOpt(sr=cyr_to_lat(text)) if text else None


def qualifier(a: dict[str, Any]) -> TextOpt | None:
    keys = [k for k in a["qualifiers"] if not k.startswith("freq:")]
    freq = [k[5:] for k in a["qualifiers"] if k.startswith("freq:")]
    en_parts = [QUALIFIER_EN[k] for k in keys] + [f"({f})" for f in freq]
    rest = (a.get("rest_sr") or "").strip()
    if not rest and not en_parts:
        return None
    return TextOpt(sr=cyr_to_lat(rest) if rest else None, en=" ".join(en_parts) if en_parts else None)


# ---------------------------------------------------------------- overrides


def apply_row_overrides(bands: list[dict[str, Any]], overrides: list[dict[str, Any]], log: list[str]) -> None:
    """`set` patches a row / application / allocation; `delete` removes an application (indexes refer to the parsed
    row, deletions are applied last)."""
    by_id = {b["id"]: b for b in bands}
    deletions: list[tuple[dict[str, Any], int, str]] = []
    for o in overrides:
        band = by_id.get(o["id"])
        if band is None:
            raise BuildError(f"overrides.yaml: no row {o['id']}")
        if o.get("delete"):
            deletions.append((band, o["application"], o["id"]))
            continue
        if "application" in o:
            target = band["applications"][o["application"]]
        elif "allocation" in o:
            target = band["allocations"][o["allocation"]]
        else:
            target = band
        target.update(o["set"])
        log.append(f"row {o['id']}: {o['set']}")
    for band, idx, rid in sorted(deletions, key=lambda d: d[1], reverse=True):
        del band["applications"][idx]
        log.append(f"row {rid}: application {idx} deleted")


# ---------------------------------------------------------------- footnotes


def build_footnotes(
    used: set[str], warnings: list[str], overrides: dict[str, Any], known_missing: dict[str, Any]
) -> tuple[dict[FootnoteKind, FootnoteFile], list[str]]:
    notes: dict[str, dict[str, Any]] = read_extract("ratel_notes.json")
    en: dict[str, dict[str, Any]] = read_extract("efis_en.json")
    amend = load_manual("footnotes-amendments.yaml")
    text_override: dict[str, Any] = overrides.get("footnote_text") or {}

    sr_text: dict[str, str] = {}
    sr_prov: dict[str, Prov] = {}
    kinds: dict[str, FootnoteKind] = {}
    for nid, n in notes.items():
        sr_text[nid] = n["text_sr"]
        sr_prov[nid] = Prov(source="ratel-uredba", page=n["page"], kind="extracted")
        kinds[nid] = n["kind"]
    for nid, a in amend.items():
        sr_text[nid] = a["text_sr"].strip()
        sr_prov[nid] = Prov(source=a["source"], page=1, kind="transcribed")
        kinds[nid] = "srb"
    for nid, o in text_override.items():
        sr_text[nid] = o["text_sr"].strip()
        sr_prov[nid] = Prov(
            source="ratel-uredba", kind="transcribed", note="manual/overrides.yaml: " + o["reason"][:120]
        )

    def kind_of(nid: str) -> FootnoteKind:
        if nid in kinds:
            return kinds[nid]
        return "itu" if nid.startswith("5.") else ("eca" if nid.startswith("ECA") else "srb")

    all_ids = set(sr_text) | set(en) | used
    out: dict[FootnoteKind, dict[str, Footnote]] = {"itu": {}, "eca": {}, "srb": {}}
    missing_logged: list[str] = []
    km = known_missing.get("footnotes", {})
    for nid in sorted(all_ids, key=_fn_sort_key):
        k = kind_of(nid)
        text = TextOpt(
            sr=cyr_to_lat(sr_text[nid]) if nid in sr_text else None,
            en=clean_en(en[nid]["text"]) if nid in en else None,
        )
        prov: list[Prov] = []
        if nid in sr_prov:
            prov.append(sr_prov[nid])
        if nid in en:
            prov.append(Prov(source="efis", kind="extracted", note=f"EFIS id {en[nid]['efisId']}"))
        if text.sr is None and text.en is None and nid in used and nid not in km:
            raise BuildError(
                f"footnote {nid} is referenced by Table 1 but has no text and is not in manual/known-missing.yaml"
            )
        if nid in used and nid in km:
            if text.sr and text.en:
                warnings.append(f"known-missing.yaml lists {nid} but it now has both texts: remove the entry")
            else:
                missing_logged.append(f"{nid}: {km[nid]['reason']}")
        out[k][nid] = Footnote(id=nid, kind=k, text=text, retired=nid not in used, prov=prov)
    files: dict[FootnoteKind, FootnoteFile] = {k: FootnoteFile(kind=k, footnotes=v) for k, v in out.items()}
    for nid in used:
        if nid not in all_ids:  # unreachable (used is part of all_ids) but keep the intent explicit
            raise BuildError(f"footnote {nid} unresolved")
    return files, missing_logged


def _fn_sort_key(nid: str) -> tuple[str, float, str]:
    m = re.match(r"^(5\.|ECA|SRB)(\d+)(.*)$", nid)
    if not m:
        return (nid, 0, "")
    return (m.group(1), int(m.group(2)), m.group(3))


# ---------------------------------------------------------------- allocation rows


def build_ranges(bands: list[dict[str, Any]]) -> list[AllocationRange]:
    cat = service_catalogue()
    out: list[AllocationRange] = []
    for b in bands:
        allocs: list[Allocation] = []
        for a in b["allocations"]:
            if a["service"] not in cat:
                raise BuildError(f"{b['label']}: service {a['service']} not in catalogue")
            allocs.append(
                Allocation(
                    service=a["service"],
                    primary=bool(a["primary"]),
                    qualifier=qualifier(a),
                    footnotes=a["footnotes"],
                )
            )
        apps: list[Application] = []
        for r in b["applications"]:
            apps.append(
                Application(
                    services=r["services"],
                    application=sr(r.get("application_sr")) or TextOpt(),
                    condition=sr(r.get("condition_sr")),
                    regulation=[ident(x) for x in r["regulation"] if x.strip() != "-"],  # "-" = none
                    standards=[ident(x) for x in r["standards"]],
                    licensing=cast(list[LicensingCode], r["licensing"]),
                    transferable=bool(r["transfer"]),
                )
            )
        out.append(
            AllocationRange(
                id=b["id"], low_hz=b["lowHz"], high_hz=b["highHz"], label=b["label"],
                ham=any(a.service in HAM_SERVICES for a in allocs),
                allocations=allocs, footnotes=b["footnotes"], applications=apps,
                prov=[Prov(source="ratel-t1", page=b["page"], kind="extracted")],
            )
        )  # fmt: skip
    return out


def dominant_group(r: AllocationRange) -> GroupId:
    cat = service_catalogue()
    prim = [cat[a.service][0].group for a in r.allocations if a.primary]
    sec = [cat[a.service][0].group for a in r.allocations if not a.primary]
    pool = [g for g in prim if g != "unallocated"] or [g for g in sec if g != "unallocated"]
    if not pool:
        return "unallocated"
    counts = Counter(pool)
    best = max(counts.values())
    return cast(GroupId, next(g for g in pool if counts[g] == best))  # most frequent, ties: first printed


def link_ham(ranges: list[AllocationRange], ham: HamData, warnings: list[str]) -> None:
    for band in ham.bands:
        overlapping = [r for r in ranges if r.ham and r.low_hz < band.high_hz and r.high_hz > band.low_hz]
        band.range_ids = [r.id for r in overlapping]
        for r in overlapping:
            if r.ham_band_id and r.ham_band_id != band.id:
                warnings.append(f"row {r.label} overlaps two ham bands: {r.ham_band_id} and {band.id}")
            else:
                r.ham_band_id = band.id


# ---------------------------------------------------------------- search


def build_search(ham: HamData) -> SearchFile:
    entries: list[tuple[str, Any, str, int]] = []
    for b in ham.bands:
        key = b.id.lower()
        entries.append((key, "band", b.id, b.low_hz))
        compact = re.sub(r"\s+", "", b.name.en.split(" band")[0].lower())
        if compact != key:
            entries.append((compact, "band", b.id, b.low_hz))
    for band_id, f in ham.channels.items():
        for c in f.channels:
            if not re.match(r"^\d", c.designator):  # unnamed channels use their frequency as designator
                entries.append((c.designator.lower(), "designator", band_id, c.freq_hz))
            entries += [(leg.lower(), "legacy", band_id, c.freq_hz) for leg in c.legacy]
    return SearchFile(entries=entries)


# ---------------------------------------------------------------- manifest


def build_manifest(decade_counts: dict[str, int], ham: HamData, footnote_counts: dict[FootnoteKind, int]) -> Manifest:
    sources = load_sources()
    cat = service_catalogue()
    generated = os.environ.get("RFDATA_BUILD_DATE") or dt.date.today().isoformat()
    return Manifest(
        data_version=DATA_VERSION,
        generated=generated,
        sources={
            s.id: SourceInfo(
                title=Text(sr=s.title_sr, en=s.title_en), url=s.url, version=s.version, sha256=s.combined_sha256,
                issuer=s.issuer, supplies=s.supplies, licence=s.licence,
            )
            for s in sources.values()
        },
        services={sid: ServiceInfo(name=Text(sr=sr_name, en=d.en), group=d.group) for sid, (d, sr_name) in cat.items()},
        groups={cast(GroupId, g): GroupInfo(name=Text(sr=v[0], en=v[1]), color=v[2]) for g, v in GROUPS.items()},
        licensing={cast(LicensingCode, k): v for k, v in LICENSING_TEXT.items()},
        decades=[
            DecadeInfo(id=d.id, name=d.name, low_hz=d.low_hz, high_hz=d.high_hz, file=f"alloc/{d.id}.json", count=decade_counts[d.id])
            for d in DECADES
        ],
        files=ChunkFiles(
            overview="overview.json", search="search.json", ham_bands="ham/bands.json",
            footnotes={k: ChunkRef(file=f"footnotes/{k}.json", count=n) for k, n in footnote_counts.items()},
            channels={b: ChunkRef(file=f"ham/channels/{b}.json", count=len(f.channels)) for b, f in ham.channels.items()},
        ),
    )  # fmt: skip


# ---------------------------------------------------------------- orchestration


def build_all() -> BuildResult:
    res = BuildResult()
    table = read_extract("ratel_table.json")
    bands: list[dict[str, Any]] = table["bands"]
    res.warnings += [f"table parse: {w}" for w in table["warnings"]]
    overrides = load_manual("overrides.yaml")
    apply_row_overrides(bands, overrides.get("rows") or [], res.overrides_applied)
    for nid in overrides.get("footnote_text") or {}:
        res.overrides_applied.append(f"footnote {nid}: text replaced")
    known_missing = load_manual("known-missing.yaml")

    ranges = build_ranges(bands)
    used = set(table["used_footnotes"])
    footnote_files, res.known_missing = build_footnotes(used, res.warnings, overrides, known_missing)

    ham = build_ham(read_extract("prilog7.json"), read_extract("srs_rules.json"))
    res.ham = ham
    res.conflicts += ham.conflicts
    res.not_allocated = ham.not_allocated
    link_ham(ranges, ham, res.warnings)

    decade_counts: dict[str, int] = {}
    for d in DECADES:
        rs = [r for r in ranges if d in decades_of(r.low_hz, r.high_hz)]
        decade_counts[d.id] = len(rs)
        res.files[f"alloc/{d.id}.json"] = AllocationFile(decade=d.id, ranges=rs)
    res.files["overview.json"] = OverviewFile(ranges=[(r.low_hz, r.high_hz, dominant_group(r), r.ham) for r in ranges])
    for k, f in footnote_files.items():
        res.files[f"footnotes/{k}.json"] = f
    res.files["ham/bands.json"] = HamBandsFile(bands=ham.bands)
    for band_id, cf in ham.channels.items():
        res.files[f"ham/channels/{band_id}.json"] = cf
    res.files["search.json"] = build_search(ham)
    res.files["manifest.json"] = build_manifest(
        decade_counts, ham, {k: len(f.footnotes) for k, f in footnote_files.items()}
    )
    res.stats = {
        "ranges": len(ranges),
        "decade_counts": decade_counts,
        "footnotes": {k: len(f.footnotes) for k, f in footnote_files.items()},
        "ham_bands": len(ham.bands),
        "channels": {b: len(f.channels) for b, f in ham.channels.items()},
    }
    return res


# ---------------------------------------------------------------- emit


def dumps(obj: Any, depth: int = 0, max_depth: int = 2, indent: str = "") -> str:
    """JSON with one record per line down to `max_depth` (readable git diffs), compact below."""
    inner = indent + " "
    if isinstance(obj, dict) and depth < max_depth:
        items = [
            f"{inner}{json.dumps(k, ensure_ascii=False)}:{dumps(v, depth + 1, max_depth, inner)}"
            for k, v in obj.items()
        ]
        return "{\n" + ",\n".join(items) + "\n" + indent + "}"
    if isinstance(obj, list) and depth < max_depth:
        if not obj:
            return "[]"
        items = [f"{inner}{dumps(v, depth + 1, max_depth, inner)}" for v in obj]
        return "[\n" + ",\n".join(items) + "\n" + indent + "]"
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def to_json_obj(m: Model) -> Any:
    return m.model_dump(mode="json", by_alias=True, exclude_none=True, exclude_defaults=True)


def emit(res: BuildResult, version: str = DATA_VERSION) -> list[Path]:
    root = paths.out_dir(version)
    written: list[Path] = []
    # remove stale files of this version so deletions propagate
    if root.exists():
        for p in sorted(root.rglob("*.json"), reverse=True):
            p.unlink()
    for rel, model in res.files.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(dumps(to_json_obj(model)) + "\n", encoding="utf-8")
        written.append(p)
    export_schema()
    return written


def _strip_null(node: Any, required: set[str] | None = None) -> None:
    """Optional fields are omitted (never null) in the emitted JSON: drop the null branch from their schema."""
    if isinstance(node, dict):
        props = node.get("properties")
        if isinstance(props, dict):
            req = set(node.get("required", []))
            for name, sub in props.items():
                if name not in req and isinstance(sub, dict) and "anyOf" in sub:
                    rest = [x for x in sub["anyOf"] if x != {"type": "null"}]
                    if len(rest) == 1:
                        sub.pop("anyOf")
                        sub.update(rest[0])
                    else:
                        sub["anyOf"] = rest
        for v in node.values():
            _strip_null(v)
    elif isinstance(node, list):
        for v in node:
            _strip_null(v)


def _strip_titles(node: Any, is_model: bool = True) -> None:
    """pydantic titles every property; json-schema-to-typescript turns those into colliding type aliases
    (Footnotes1, Footnotes2, ...). Keep only the model titles, so interfaces are named after the models."""
    if isinstance(node, dict):
        if not is_model:
            node.pop("title", None)
        for k, v in node.items():
            if k == "properties" and isinstance(v, dict):
                for sub in v.values():
                    _strip_titles(sub, is_model=False)
            elif k == "$defs" and isinstance(v, dict):
                for sub in v.values():
                    _strip_titles(sub, is_model=True)
            else:
                _strip_titles(v, is_model=False)
    elif isinstance(node, list):
        for v in node:
            _strip_titles(v, is_model=False)


def _fix_for_ts(node: Any) -> None:
    """json-schema-to-typescript understands draft-07 tuples (`items: [...]`), not `prefixItems`; and a `$ref` with a
    sibling `description` becomes a duplicate interface (TextOpt1, TextOpt2): keep bare `$ref`s."""
    if isinstance(node, dict):
        if "prefixItems" in node:
            node["items"] = node.pop("prefixItems")
        if "$ref" in node and len(node) > 1:
            for k in [k for k in node if k != "$ref"]:
                del node[k]
        for v in node.values():
            _fix_for_ts(v)
    elif isinstance(node, list):
        for v in node:
            _fix_for_ts(v)


def export_schema() -> list[Path]:
    paths.SCHEMA_DIR.mkdir(parents=True, exist_ok=True)
    out: list[Path] = []
    for name, model in SCHEMA_FILES.items():
        schema = model.model_json_schema(by_alias=True, mode="serialization")
        _strip_null(schema)
        _strip_titles(schema)
        _fix_for_ts(schema)
        p = paths.SCHEMA_DIR / f"{name}.schema.json"
        p.write_text(json.dumps(schema, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        out.append(p)
    return out


def emit_with_info() -> BuildResult:
    """Build, write the JSON files and schema, and store build info for `validate` / report.md."""
    res = build_all()
    written = emit(res)
    sizes = {str(p.relative_to(paths.out_dir(DATA_VERSION))): p.stat().st_size for p in written}
    info = {
        "warnings": res.warnings,
        "conflicts": res.conflicts,
        "stats": res.stats,
        "not_allocated": res.not_allocated,
        "known_missing": res.known_missing,
        "overrides_applied": res.overrides_applied,
        "sizes": sizes,
    }
    paths.EXTRACT_DIR.mkdir(parents=True, exist_ok=True)
    (paths.EXTRACT_DIR / "build_info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
    total = sum(sizes.values())
    print(
        f"  {len(written)} files, {total / 1024:.0f} KiB raw; {len(res.warnings)} warnings, {len(res.conflicts)} precedence conflicts"
    )
    return res
