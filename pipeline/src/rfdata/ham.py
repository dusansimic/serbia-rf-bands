"""Amateur band data: 26 bands (rights, segments, spots) and channel plans for 2 m, 70 cm, 23 cm, 10 m and 6 m.

Source precedence (higher wins on conflict): RATEL regulations > SRS Prilog 7 > SRS repeater rules > SRS band plans
(HF 2016, V/U/SHF 2020) > IARU R1 (gap filler only). Every conflict resolved by precedence is appended to
`HamData.conflicts` and listed in report.md.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, cast

from .models import (
    Channel,
    ChannelFile,
    ChannelKind,
    ChannelStatus,
    ClassId,
    ClassRights,
    HamBand,
    Mode,
    Prov,
    ProvKind,
    Rights,
    Segment,
    Spot,
    SpotKind,
    Text,
    TextOpt,
)
from .srs.prilog7 import RASTER_HZ, freq_hz
from .text import fmt_mhz
from .yamlio import load_manual

T3_NOTE = "withinRegulation checked against Table 3"
RPT_PAGE = 11  # srs-rpt-2025: Prilog 4, CTCSS recommendation
CTCSS_HZ = 123.0


def prov(source: str, page: int | None, kind: ProvKind, note: str | None = None) -> Prov:
    return Prov(source=source, page=page, kind=kind, note=note)


@dataclass
class HamData:
    bands: list[HamBand] = field(default_factory=list)
    channels: dict[str, ChannelFile] = field(default_factory=dict)
    conflicts: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    not_allocated: list[str] = field(default_factory=list)


def band_name(band_id: str, label: str) -> Text:
    return Text(sr=f"Opseg {band_id} ({label})", en=f"{band_id} band ({label})")


# ---------------------------------------------------------------- bands from YAML


def _rights(raw: dict[str, Any], notes: dict[int, str]) -> Rights:
    classes: dict[ClassId, ClassRights] = {
        cast(ClassId, k): ClassRights(max_power_w=float(v), power_ref=raw["power_ref"])
        for k, v in raw["power_w"].items()
    }
    return Rights(
        low_hz=raw["low_hz"],
        high_hz=raw["high_hz"],
        status=raw["status"],
        classes=classes,
        notes=[TextOpt(en=notes[n]) for n in raw["notes"]],
        prov=[prov(raw["source"], raw["page"], "transcribed")],
    )


def _segment(raw: dict[str, Any]) -> Segment:
    return Segment(
        id=f"{raw['low_hz']}-{raw['high_hz']}",
        low_hz=raw["low_hz"],
        high_hz=raw["high_hz"],
        max_bw_hz=raw.get("max_bw_hz"),
        modes=raw["modes"],
        usage=TextOpt(en=raw["usage"]),
        prov=[prov(raw["source"], raw["page"], "transcribed")],
    )


def _spot(raw: dict[str, Any]) -> Spot:
    return Spot(
        freq_hz=raw["freq_hz"],
        label=TextOpt(en=raw["label"]),
        kind=cast(SpotKind, raw["kind"]),
        prov=[prov(raw["source"], raw["page"], "transcribed")],
    )


def load_bands() -> tuple[list[HamBand], list[str]]:
    data = load_manual("ham-bands.yaml")
    notes: dict[int, str] = data["ratel_table2_notes"]
    bands: list[HamBand] = []
    for b in data["bands"]:
        rights = [_rights(r, notes) for r in b["rights"]]
        classes = sorted({c for r in rights for c in r.classes})
        bands.append(
            HamBand(
                id=b["id"],
                name=band_name(b["name"], b["label"]),
                low_hz=min(r.low_hz for r in rights),
                high_hz=max(r.high_hz for r in rights),
                classes=cast(list[ClassId], classes),
                rights=rights,
                segments=[_segment(s) for s in b["segments"]],
                spots=[_spot(s) for s in b["spots"]],
                range_ids=[],
            )
        )
    return bands, list(data.get("not_allocated_in_serbia", []))


# ---------------------------------------------------------------- shared helpers


class Context:
    """Lookup helpers shared by the channel generators."""

    def __init__(self, bands: list[HamBand], t3: dict[str, Any], data: HamData):
        self.bands = {b.id: b for b in bands}
        self.t3 = t3
        self.data = data

    def segment_id(self, band_id: str, freq: int) -> str | None:
        for s in self.bands[band_id].segments:
            if s.low_hz <= freq < s.high_hz:
                return s.id
        return None

    def segment_modes(self, band_id: str, freq: int) -> list[Mode]:
        for s in self.bands[band_id].segments:
            if s.low_hz <= freq < s.high_hz:
                return list(s.modes)
        return []

    def spot_label(self, band_id: str, freq: int) -> TextOpt | None:
        for sp in self.bands[band_id].spots:
            if sp.freq_hz == freq:
                return sp.label
        return None

    def within_regulation(self, band_id: str, out_hz: int, in_hz: int) -> bool:
        for r in self.t3["ranges"]:
            if r["band"] != band_id:
                continue
            tx, rx = r["tx_hz"], r["rx_hz"]
            if tx[0] <= out_hz <= tx[1] and rx[0] <= in_hz <= rx[1] and in_hz - out_hz == rx[0] - tx[0]:
                return True
        return False


def _chan(
    *,
    id: str,
    designator: str,
    kind: ChannelKind,
    freq_hz: int,
    modes: list[Mode],
    prov_: list[Prov],
    legacy: list[str] | None = None,
    input_hz: int | None = None,
    segment_id: str | None = None,
    status: ChannelStatus = "active",
    within: bool = True,
    usage: TextOpt | None = None,
    ctcss: float | None = None,
    input_of: str | None = None,
) -> Channel:
    leg = [x for x in dict.fromkeys(legacy or []) if x != designator]
    return Channel(
        id=id,
        designator=designator,
        legacy=leg,
        kind=kind,
        freq_hz=freq_hz,
        input_hz=input_hz,
        shift_hz=(input_hz - freq_hz) if input_hz is not None else None,
        ctcss_hz=ctcss,
        input_of=input_of,
        segment_id=segment_id,
        modes=modes,
        status=status,
        within_regulation=within,
        usage=usage,
        prov=prov_,
    )


# ---------------------------------------------------------------- 2 m


def build_2m(ctx: Context, rules: dict[str, dict[str, Any]]) -> ChannelFile:
    cfg = load_manual("channels-2m.yaml")
    usage = cfg["usage"]
    vsrc = cfg["digital_spots_source"]
    chans: list[Channel] = []

    def ptxt(des: str) -> TextOpt | None:
        return TextOpt(en=usage[des]) if des in usage else None

    for sp in cfg["digital_spots"]:
        f = sp["freq_hz"]
        des = fmt_mhz(f)
        chans.append(
            _chan(
                id=des, designator=des, kind="digital", freq_hz=f, modes=[sp["mode"]],
                prov_=[prov(vsrc["source"], vsrc["page"], "transcribed")],
                segment_id=ctx.segment_id("2m", f), usage=TextOpt(en=sp["usage"]),
            )
        )  # fmt: skip

    def vfreq(n: int) -> int:
        return 145_000_000 + n * 12_500

    for n in (16, 64):
        des = f"V{n}"
        legacy = {16: "S8", 64: "S32"}[n]
        chans.append(
            _chan(
                id=des, designator=des, kind="spot", freq_hz=vfreq(n), modes=["fm", "dv", "space"], legacy=[legacy],
                prov_=[prov("srs-vhf-bandplan", 2, "transcribed", "space communication channel named in the band plan"),
                       prov("iaru-r1-vhf-handbook", 66, "transcribed")],
                segment_id=ctx.segment_id("2m", vfreq(n)), usage=ptxt(des),
            )
        )  # fmt: skip
    for n in range(17, 46):
        des = f"V{n}"
        f = vfreq(n)
        legacy = [f"S{n // 2}"] if n % 2 == 0 else []
        chans.append(
            _chan(
                id=des, designator=des, kind="simplex", freq_hz=f, modes=["fm", "dv"], legacy=legacy,
                prov_=[prov("srs-vhf-bandplan", 2, "derived",
                            "FM simplex segment 145.206-145.5625 MHz of the SRS VHF band plan on the 12.5 kHz raster"),
                       prov("iaru-r1-vhf-handbook", 66, "transcribed", "V-channel numbering")],
                segment_id=ctx.segment_id("2m", f), usage=ptxt(des),
            )
        )  # fmt: skip
    for n in range(46, 64):
        des = f"RV{n}"
        f = vfreq(n)
        in_hz = f - 600_000
        in_rules = rules.get(des)
        if in_rules:
            if (in_rules["out_hz"], in_rules["in_hz"]) != (f, in_hz):
                raise ValueError(f"{des}: SRS rules table {in_rules} contradicts V-raster {f}/{in_hz}")
            legacy = list(in_rules["legacy"])
            p = [prov("srs-rpt-2025", in_rules["page"], "extracted", "Prilog 3, table 1 (144 MHz)")]
            status: ChannelStatus = "active"
            ctcss: float | None = CTCSS_HZ
            p.append(prov("srs-rpt-2025", RPT_PAGE, "transcribed", "CTCSS 123.0 Hz recommended (Prilog 4)"))
        else:
            legacy = []
            p = [
                prov(
                    "ratel-pravilnik-ars",
                    4,
                    "derived",
                    "inside Table 3 output range; not listed in SRS Prilog 3",
                )
            ]
            status = "reserved"
            ctcss = None
        if n >= 48 and n % 2 == 1:
            legacy = [f"R{(n - 48) // 2}x"]  # Serbian in-between channels, written R0x, R1x ...
        within = ctx.within_regulation("2m", f, in_hz)
        p.append(prov("ratel-pravilnik-ars", 4, "derived", T3_NOTE))
        chans.append(
            _chan(
                id=des, designator=des, kind="repeater", freq_hz=f, input_hz=in_hz, modes=["fm", "dv"], legacy=legacy,
                prov_=p, segment_id=ctx.segment_id("2m", f), status=status, within=within, ctcss=ctcss,
            )
        )  # fmt: skip
    chans.sort(key=lambda c: (c.freq_hz, c.designator))
    return ChannelFile(
        band_id="2m", raster_hz=12_500, numbering=Text(sr=cfg["numbering"]["sr"], en=cfg["numbering"]["en"]),
        channels=chans,
    )  # fmt: skip


# ---------------------------------------------------------------- 70 cm


def p7_segments(ctx: Context, band: HamBand) -> list[str]:
    """Replace the 70 cm segments by Prilog 7's (authoritative); fill gaps from the UHF band plan. Returns conflicts."""
    cfg = load_manual("prilog7-segments.yaml")
    src, page = cfg["source"], cfg["page"]
    plan = band.segments  # SRS UHF band plan segments from ham-bands.yaml
    new: list[Segment] = []
    covered: list[tuple[int, int]] = []
    for s in cfg["segments"]:
        lo = freq_hz(s["from"])
        hi = freq_hz(s["to"]) + RASTER_HZ
        covered.append((lo, hi))
        note = f"U{s['from']}-U{s['to']}"
        if "power_w" in s:
            note += f"; SRS power hint {s['power_w']} W (not in RATEL Table 2)"
        new.append(
            Segment(
                id=f"{lo}-{hi}", low_hz=lo, high_hz=hi, modes=s["modes"],
                usage=TextOpt(sr=s["label"], en=s["usage_en"]),
                prov=[prov(src, page, "transcribed", note)],
            )
        )  # fmt: skip
    conflicts: list[str] = []
    # gaps in Prilog 7 within the band
    cursor = band.low_hz
    gaps: list[tuple[int, int]] = []
    for lo, hi in sorted(covered):
        if lo > cursor:
            gaps.append((cursor, lo))
        cursor = max(cursor, hi)
    if cursor < band.high_hz:
        gaps.append((cursor, band.high_hz))
    for glo, ghi in gaps:
        for ps in plan:
            lo, hi = max(glo, ps.low_hz), min(ghi, ps.high_hz)
            if lo < hi:
                new.append(
                    Segment(
                        id=f"{lo}-{hi}", low_hz=lo, high_hz=hi, modes=list(ps.modes), max_bw_hz=ps.max_bw_hz,
                        usage=ps.usage,
                        prov=[prov("srs-uhf-bandplan", 1, "derived", "UHF band plan segment clipped to the range where Prilog 7 is silent")],
                    )
                )  # fmt: skip
    # precedence log: every UHF-plan segment that overlaps Prilog 7 segments is superseded by them
    for ps in plan:
        over = [s for s in new if s.prov[0].source == src and s.low_hz < ps.high_hz and ps.low_hz < s.high_hz]
        if over:
            labels = ", ".join(sorted({s.usage.sr or "" for s in over})[:4])
            conflicts.append(
                f"70 cm segment {fmt_mhz(ps.low_hz)}-{fmt_mhz(ps.high_hz)} MHz ({','.join(ps.modes)}) from the SRS UHF "
                f"band plan is superseded by {len(over)} SRS Prilog 7 segment(s) ({labels}...)"
            )
    new.sort(key=lambda s: s.low_hz)
    band.segments = new
    return conflicts


def _p7_legacy(n: int, tokens: list[str]) -> list[str]:
    return list(tokens)


def build_70cm(ctx: Context, cells: list[dict[str, Any]], rules: dict[str, dict[str, Any]]) -> ChannelFile:
    outputs: dict[int, dict[str, Any]] = {}  # repeater k -> {input_n, disabled}
    for c in cells:
        for r in c["roles"]:
            if r["role"] == "input":
                if r["repeater"] in outputs:
                    raise ValueError(f"RU{r['repeater']} has two input channels in Prilog 7")
                outputs[r["repeater"]] = {"input_n": c["n"], "disabled": r["disabled"]}
    for c in cells:
        for r in c["roles"]:
            if r["role"] == "output":
                outputs.setdefault(r["repeater"], {"input_n": None, "disabled": r["disabled"]})
                if r["repeater"] != c["n"]:
                    raise ValueError("output role on foreign cell")
    chans: list[Channel] = []
    for c in cells:
        n = c["n"]
        f = freq_hz(n)
        seg = ctx.segment_id("70cm", f)
        smodes = ctx.segment_modes("70cm", f)
        base_prov: list[Prov] = []
        spot = ctx.spot_label("70cm", f)
        out_role = next((r for r in c["roles"] if r["role"] == "output"), None)
        in_role = next((r for r in c["roles"] if r["role"] == "input"), None)
        legacy_tokens = list(c["legacy"])
        if n in outputs:  # repeater output cell (labelled, or implied by an input cell naming it: RU756-RU767)
            info = outputs[n]
            in_n = info["input_n"]
            in_hz = freq_hz(in_n) if in_n is not None else None
            disabled = info["disabled"]
            within = ctx.within_regulation("70cm", f, in_hz) if in_hz is not None else False
            legacy = [f"U{n}", f"RU{n:03d}", *_p7_legacy(n, legacy_tokens)]
            if 368 <= n <= 399:
                legacy.append(f"RU{(n - 368) // 2}" + ("x" if n % 2 else ""))  # pre-2025 SRS names (RU0 = RU368)
            col = next((lb["color"] for lb in c["labels"] if lb["text"] == f"RU{n}"), None)
            modes: list[Mode] = ["digital"] if col == "dark-red" else ["fm"]
            ctcss = None
            p = list(base_prov)
            if not out_role:
                p.append(
                    prov(
                        "srs-p7-uhf",
                        1,
                        "derived",
                        "output cell is not labelled in the PDF; implied by the input cell",
                    )
                )
            rule = rules.get(f"RU{n}")
            if rule:
                if (rule["out_hz"], rule["in_hz"]) != (f, in_hz):
                    ctx.data.conflicts.append(
                        f"RU{n}: SRS repeater rules Prilog 3 say {rule['out_hz']}/{rule['in_hz']} Hz, Prilog 7 says {f}/{in_hz}; Prilog 7 wins"
                    )
                p.append(prov("srs-rpt-2025", rule["page"], "extracted", "Prilog 3, table 2 (432 MHz)"))
                ctcss = CTCSS_HZ
            p.append(prov("ratel-pravilnik-ars", 4, "derived", T3_NOTE))
            chans.append(
                _chan(
                    id=f"U{n}", designator=f"RU{n}", kind="repeater", freq_hz=f, input_hz=in_hz, modes=modes,
                    legacy=legacy, prov_=p, segment_id=seg, status="unavailable" if disabled else "active",
                    within=within, usage=spot, ctcss=ctcss,
                )
            )  # fmt: skip
        elif in_role:
            k = in_role["repeater"]
            out_hz = freq_hz(k)
            within = ctx.within_regulation("70cm", out_hz, f)
            p = list(base_prov)
            p.append(prov("ratel-pravilnik-ars", 4, "derived", T3_NOTE))
            chans.append(
                _chan(
                    id=f"U{n}", designator=f"U{n}", kind="repeater", freq_hz=f, modes=["repeater_input"],
                    legacy=_p7_legacy(n, legacy_tokens) , prov_=p, segment_id=seg,
                    status="unavailable" if in_role["disabled"] else "active", within=within,
                    input_of=f"RU{k}",
                )
            )  # fmt: skip
        else:
            if "link" in smodes:
                kind: ChannelKind = "link"
            elif "beacon" in smodes:
                kind = "spot"
            elif "digital" in smodes and not (set(smodes) & {"fm", "ssb", "cw", "all", "satellite"}):
                kind = "digital"
            else:
                kind = "simplex"
            chans.append(
                _chan(
                    id=f"U{n}", designator=f"U{n}", kind=kind, freq_hz=f, modes=smodes or ["all"],
                    legacy=_p7_legacy(n, legacy_tokens), prov_=base_prov, segment_id=seg, usage=spot,
                )
            )  # fmt: skip
    return ChannelFile(
        band_id="70cm", raster_hz=RASTER_HZ, prov=[prov("srs-p7-uhf", 1, "extracted", "grid cell of the channel table")],
        numbering=Text(
            sr="IARU R1 (Tel Aviv 1996): U<n> = 430 MHz + n x 12,5 kHz (SRS piše bez nula: U0, U800); RU<n> = repeater čiji je izlaz U<n>. Stari nazivi (RU0 = 434,600) u legacy.",
            en="IARU R1 (Tel Aviv 1996): U<n> = 430 MHz + n x 12.5 kHz (SRS writes them unpadded: U0, U800); RU<n> = repeater whose output is U<n>. Old SRS names (RU0 = 434.600) are listed as legacy.",
        ),
        channels=chans,
    )  # fmt: skip


# ---------------------------------------------------------------- 23 cm, 10 m, 6 m (lowest precedence)


def build_23cm(ctx: Context, rules: dict[str, dict[str, Any]]) -> ChannelFile:
    cfg = load_manual("channels-gap-fill.yaml")["23cm"]
    src, page = cfg["source"], cfg["page"]
    chans: list[Channel] = []
    seen: set[str] = set()

    def add(des: str, kind: ChannelKind, f: int, modes: list[Mode], p: list[Prov], in_hz: int | None = None,
            usage: str | None = None, ctcss: float | None = None, cid: str | None = None) -> None:  # fmt: skip
        cid = cid or des
        if cid in seen:
            raise ValueError(f"duplicate 23 cm channel {cid}")
        seen.add(cid)
        within = ctx.within_regulation("23cm", f, in_hz) if in_hz is not None else True
        if in_hz is not None:
            p = [*p, prov("ratel-pravilnik-ars", 4, "derived", T3_NOTE)]
        chans.append(
            _chan(
                id=cid, designator=des, kind=kind, freq_hz=f, input_hz=in_hz, modes=modes, prov_=p,
                segment_id=ctx.segment_id("23cm", f), within=within, usage=TextOpt(en=usage) if usage else None,
                ctcss=ctcss,
            )
        )  # fmt: skip

    derived = prov(src, page, "derived", "interior channel numbering derived from the plan's 25 kHz raster")
    for n in range(20):  # RM0-RM19 from SRS repeater rules
        des = f"RM{n}"
        r = rules[des]
        add(des, "repeater", r["out_hz"], ["fm", "dv"],
            [prov("srs-rpt-2025", r["page"], "extracted", "Prilog 3, table 3 (1.2 GHz)"),
             prov("srs-rpt-2025", RPT_PAGE, "transcribed", "CTCSS 123.0 Hz recommended (Prilog 4)")],
            in_hz=r["in_hz"], ctcss=CTCSS_HZ)  # fmt: skip
    sm = cfg["simplex_sm"]
    for n in range(sm["first"], sm["last"] + 1):
        u = sm["usage"].get(n) or ("FM internet gateway" if n >= sm["gateway_from"] else None)
        add(f"SM{n}", "simplex", sm["base_hz"] + n * cfg["raster_hz"], ["fm", "dv"], [derived], usage=u)
    rs = cfg["simplex_rs"]
    for n in range(rs["first"], rs["last"] + 1):
        add(
            f"RS{n}",
            "simplex",
            rs["base_hz"] + n * cfg["raster_hz"],
            ["fm", "dv"],
            [derived],
            usage="Mixed analog/digital simplex",
        )
    rr = cfg["repeaters_r"]
    for n in range(rr["first"], rr["last"] + 1):
        o = rr["out_base_hz"] + (n - rr["first"]) * cfg["raster_hz"]
        add(f"R{n}", "repeater", o, ["fm", "dv"], [derived], in_hz=o + rr["shift_hz"])
    r28 = cfg["repeaters_out28"]
    for i in range(r28["count"]):
        o = r28["out_base_hz"] + i * cfg["raster_hz"]
        des = fmt_mhz(o)
        add(des, "repeater", o, ["fm", "dv"], [prov(src, 1, "derived", "no IARU designator in the sources")],
            in_hz=o + r28["shift_hz"], cid=f"out-{des}")  # fmt: skip
    for f in cfg["data_dd_hz"]:
        add(fmt_mhz(f), "digital", f, ["digital"], [prov(src, page, "transcribed", "150 kHz wide high-speed digital data channel")],
            usage="High-speed digital data (150 kHz)", cid=f"DD-{fmt_mhz(f)}")  # fmt: skip
    tail = cfg["simplex_tail"]
    f = tail["first_hz"]
    while f <= tail["last_hz"]:
        add(fmt_mhz(f), "simplex", f, ["fm", "dv"], [derived], cid=f"CH-{fmt_mhz(f)}")
        f += cfg["raster_hz"]
    chans.sort(key=lambda c: (c.freq_hz, c.designator))
    return ChannelFile(
        band_id="23cm", raster_hz=cfg["raster_hz"],
        numbering=Text(
            sr="RM<n>: repeateri iz pravilnika SRS (izlaz 1297,000 + n x 25 kHz, ulaz -6 MHz); SM, RS i R<n> iz SRS UHF plana; kanali bez oznake nose frekvenciju kao oznaku.",
            en="RM<n>: repeaters from the SRS rules (output 1297.000 + n x 25 kHz, input -6 MHz); SM, RS and R<n> from the SRS UHF plan; channels without a designator use their frequency as designator.",
        ),
        channels=chans,
    )  # fmt: skip


def build_10m(ctx: Context) -> ChannelFile:
    cfg = load_manual("channels-gap-fill.yaml")["10m"]
    src, page = cfg["source"], cfg["page"]
    chans: list[Channel] = []
    rp = cfg["repeaters"]
    note = "IARU R1 repeater channel; RATEL Pravilnik Table 3 lists no repeater range for 10 m"
    for n in range(rp["first"], rp["last"] + 1):
        o = rp["out_base_hz"] + n * rp["step_hz"]
        chans.append(
            _chan(
                id=rp["designator"].format(n=n), designator=rp["designator"].format(n=n), kind="repeater", freq_hz=o,
                input_hz=o + rp["shift_hz"], modes=["fm"], prov_=[prov(src, page, "derived", note)],
                segment_id=ctx.segment_id("10m", o), within=False,
            )
        )  # fmt: skip
    for sp in cfg["spots"]:
        chans.append(
            _chan(
                id=sp["designator"], designator=sp["designator"], kind="spot", freq_hz=sp["freq_hz"], modes=[sp["mode"]],
                prov_=[prov(src, page, "transcribed")], segment_id=ctx.segment_id("10m", sp["freq_hz"]),
                usage=TextOpt(en=sp["usage"]),
            )
        )  # fmt: skip
    chans.sort(key=lambda c: (c.freq_hz, c.designator))
    return ChannelFile(
        band_id="10m", raster_hz=cfg["raster_hz"],
        numbering=Text(
            sr="IARU R1: RH1-RH8 = FM repeateri, izlaz 29,610 MHz + n x 10 kHz, ulaz -100 kHz.",
            en="IARU R1: RH1-RH8 = FM repeaters, output 29.610 MHz + n x 10 kHz, input -100 kHz.",
        ),
        channels=chans,
    )  # fmt: skip


def build_6m(ctx: Context) -> ChannelFile:
    cfg = load_manual("channels-gap-fill.yaml")["6m"]
    src, page = cfg["source"], cfg["page"]
    chans: list[Channel] = []
    base = cfg["base_hz"]
    sx = cfg["simplex"]
    for n in range(sx["first"], sx["last"] + 1):
        f = base + n * cfg["raster_hz"]
        chans.append(
            _chan(
                id=f"F{n}", designator=f"F{n}", kind="spot" if n == sx["calling"] else "simplex", freq_hz=f,
                modes=["fm", "dv"], prov_=[prov(src, page, "derived", "IARU F-channel numbering; band plan on page 37")],
                segment_id=ctx.segment_id("6m", f),
                usage=TextOpt(en="FM calling frequency") if n == sx["calling"] else None,
            )
        )  # fmt: skip
    rp = cfg["repeaters"]
    note = "IARU R1 repeater channel; RATEL Pravilnik Table 3 lists no repeater range for 6 m"
    for n in range(rp["first"], rp["last"] + 1):
        f = base + n * cfg["raster_hz"]
        chans.append(
            _chan(
                id=f"RF{n}", designator=f"RF{n}", kind="repeater", freq_hz=f, input_hz=f + rp["shift_hz"], modes=["fm", "dv"],
                prov_=[prov(src, page, "derived", note)], segment_id=ctx.segment_id("6m", f), within=False,
            )
        )  # fmt: skip
    chans.sort(key=lambda c: (c.freq_hz, c.designator))
    return ChannelFile(
        band_id="6m", raster_hz=cfg["raster_hz"],
        numbering=Text(
            sr="IARU R1: F<nn> = 51,000 MHz + nn x 10 kHz (F51 = FM poziv); RF<nn> = repeater čiji je izlaz F<nn>, ulaz -600 kHz.",
            en="IARU R1: F<nn> = 51.000 MHz + nn x 10 kHz (F51 = FM calling); RF<nn> = repeater whose output is F<nn>, input -600 kHz.",
        ),
        channels=chans,
    )  # fmt: skip


def build_ham(cells: list[dict[str, Any]], rules: dict[str, dict[str, Any]]) -> HamData:
    data = HamData()
    data.bands, data.not_allocated = load_bands()
    t3 = load_manual("repeater-ranges.yaml")
    ctx = Context(data.bands, t3, data)
    data.conflicts += p7_segments(ctx, ctx.bands["70cm"])
    files = {
        "2m": build_2m(ctx, rules),
        "70cm": build_70cm(ctx, cells, rules),
        "23cm": build_23cm(ctx, rules),
        "10m": build_10m(ctx),
        "6m": build_6m(ctx),
    }
    for band_id, f in files.items():
        data.channels[band_id] = f
        b = ctx.bands[band_id]
        b.channels_ref = f"ham/channels/{band_id}.json"
        b.channel_count = len(f.channels)
    return data
