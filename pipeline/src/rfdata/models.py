"""Pydantic models: the single source of truth for the static JSON contract (plan section 05).

All frequencies are integer Hz. JSON field names are camelCase. `uv run rfdata build` exports JSON Schema for
these models to pipeline/schema/*.json; the web app generates its TypeScript types from there.
"""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

Hz = Annotated[int, Field(ge=0, description="Frequency or bandwidth in integer hertz")]

DecadeId = Literal["vlf", "lf", "mf", "hf", "vhf", "uhf", "shf", "ehf", "thf"]
GroupId = Literal["fixed", "mobile", "broadcasting", "amateur", "radiodetermination", "space", "science", "unallocated"]
LicensingCode = Literal["PZ", "JN", "PN", "OO"]
ClassId = Literal["A", "B", "C"]
PowerRef = Literal["PEP", "ERP", "EIRP"]
FootnoteKind = Literal["itu", "eca", "srb"]
ProvKind = Literal["extracted", "transcribed", "derived"]
Mode = Literal[
    "all",
    "cw",
    "narrow",
    "mgm",
    "digital",
    "ssb",
    "am",
    "fm",
    "dv",
    "atv",
    "datv",
    "beacon",
    "satellite",
    "simplex",
    "repeater_input",
    "repeater_output",
    "link",
    "space",
    "guard",
]
SpotKind = Literal["calling", "beacon", "aprs", "sstv", "other"]
ChannelKind = Literal["simplex", "repeater", "spot", "digital", "link"]
ChannelStatus = Literal["active", "reserved", "unavailable"]


class Model(BaseModel):
    """Base: camelCase JSON names. Fields with defaults are omitted from the emitted JSON when they hold the default
    (empty lists, false, ...) to keep the data small; consumers must treat a missing field as its default."""

    model_config = ConfigDict(
        alias_generator=to_camel, populate_by_name=True, extra="forbid", use_attribute_docstrings=True
    )


class Text(Model):
    """Bilingual text: `sr` is Serbian Latin (deterministically transliterated from Cyrillic), `en` English."""

    sr: str
    en: str


class TextOpt(Model):
    """Text that exists in at least one language; the other is missing in the sources (UI falls back)."""

    sr: str | None = None
    en: str | None = None


class Prov(Model):
    """Provenance of a datum."""

    source: str
    """Source id, a key of manifest.sources"""
    page: int | None = None
    """1-based PDF page of the pinned source file"""
    note: str | None = None
    kind: ProvKind
    """extracted: parsed by code; transcribed: typed by hand from the document; derived: computed from other data"""


# ---------------------------------------------------------------- manifest


class SourceInfo(Model):
    title: Text
    url: str
    version: str
    sha256: str
    issuer: str
    supplies: str
    licence: str


class ServiceInfo(Model):
    name: Text
    group: GroupId


class GroupInfo(Model):
    name: Text
    color: str = Field(pattern=r"^#[0-9a-f]{6}$")


class DecadeInfo(Model):
    id: DecadeId
    name: Text
    low_hz: Hz
    high_hz: Hz
    file: str
    count: int


class ChunkRef(Model):
    file: str
    count: int


class ChunkFiles(Model):
    overview: str
    search: str
    ham_bands: str
    footnotes: dict[FootnoteKind, ChunkRef]
    channels: dict[str, ChunkRef]
    """ham band id -> channel file"""


class Manifest(Model):
    data_version: str
    generated: str
    """ISO date of the build"""
    sources: dict[str, SourceInfo]
    services: dict[str, ServiceInfo]
    groups: dict[GroupId, GroupInfo]
    licensing: dict[LicensingCode, Text]
    decades: list[DecadeInfo]
    files: ChunkFiles


# ---------------------------------------------------------------- allocation chunks


class Allocation(Model):
    service: str
    primary: bool
    qualifier: TextOpt | None = None
    footnotes: list[str] = []
    """Footnotes printed on this service line"""


class Application(Model):
    services: list[str] = []
    """Services of the table cell this application belongs to (empty: service-independent application)"""
    application: TextOpt
    condition: TextOpt | None = None
    """Sub-range or user restriction, as printed"""
    regulation: list[str] = []
    standards: list[str] = []
    licensing: list[LicensingCode] = []
    transferable: bool = False


class AllocationRange(Model):
    id: str
    """"<lowHz>-<highHz>" of the row"""
    low_hz: Hz
    high_hz: Hz
    label: str
    """Range label as printed in the table"""
    ham: bool = False
    """Has an amateur or amateur-satellite allocation"""
    ham_band_id: str | None = None
    allocations: list[Allocation]
    footnotes: list[str] = []
    """Footnotes applying to the whole band"""
    applications: list[Application] = []
    prov: list[Prov]


class AllocationFile(Model):
    decade: DecadeId
    ranges: list[AllocationRange]


class OverviewFile(Model):
    ranges: list[tuple[Hz, Hz, GroupId, bool]]
    """[lowHz, highHz, dominantGroup, ham] for every allocation row"""


class Footnote(Model):
    id: str
    kind: FootnoteKind
    text: TextOpt
    retired: bool = False
    """Defined in Annex 1 but no longer referenced by any row of Table 1"""
    prov: list[Prov]


class FootnoteFile(Model):
    kind: FootnoteKind
    footnotes: dict[str, Footnote]


# ---------------------------------------------------------------- ham bands


class ClassRights(Model):
    max_power_w: float
    power_ref: PowerRef


class Rights(Model):
    low_hz: Hz
    high_hz: Hz
    status: Literal["primary", "secondary"]
    classes: dict[ClassId, ClassRights]
    notes: list[TextOpt] = []
    prov: list[Prov]


class Segment(Model):
    id: str
    low_hz: Hz
    high_hz: Hz
    max_bw_hz: Hz | None = None
    modes: list[Mode]
    usage: TextOpt
    prov: list[Prov]


class Spot(Model):
    freq_hz: Hz
    label: TextOpt
    kind: SpotKind
    prov: list[Prov]


class HamBand(Model):
    id: str
    name: Text
    low_hz: Hz
    high_hz: Hz
    classes: list[ClassId]
    rights: list[Rights]
    segments: list[Segment]
    spots: list[Spot]
    range_ids: list[str] = []
    """Allocation rows (alloc chunks) overlapping this band that contain an amateur service"""
    channels_ref: str | None = None
    channel_count: int | None = None


class HamBandsFile(Model):
    bands: list[HamBand]


class Channel(Model):
    id: str
    designator: str
    legacy: list[str] = []
    """Other names of the channel (old SRS names, zero-padded IARU forms)"""
    kind: ChannelKind
    freq_hz: Hz
    """Output frequency (what a listener tunes to)"""
    input_hz: Hz | None = None
    shift_hz: int | None = None
    ctcss_hz: float | None = None
    input_of: str | None = None
    """70 cm grid cells that are the INPUT of a repeater (kind repeater, no inputHz): designator of that repeater"""
    segment_id: str | None = None
    modes: list[Mode]
    status: ChannelStatus = "active"
    within_regulation: bool = True
    """false: outside the RATEL repeater ranges (Pravilnik 82/24 Table 3)"""
    usage: TextOpt | None = None
    prov: list[Prov] = []
    """Provenance specific to this channel; the full provenance is ChannelFile.prov + Channel.prov"""


class ChannelFile(Model):
    band_id: str
    raster_hz: Hz
    numbering: Text
    prov: list[Prov] = []
    """Provenance shared by every channel of the file (70 cm: the Prilog 7 grid)"""
    channels: list[Channel]


class SearchFile(Model):
    entries: list[tuple[str, Literal["band", "designator", "legacy"], str, Hz]]
    """[key, kind, bandId, freqHz]: key is lower-case; freqHz is the band start (kind band) or the channel output
    frequency (the web app resolves the channel from it)"""


class Contract(Model):
    """Aggregate of every file type; exists so one JSON Schema/TypeScript generation yields all types."""

    manifest: Manifest
    overview: OverviewFile
    search: SearchFile
    alloc: AllocationFile
    footnotes: FootnoteFile
    ham_bands: HamBandsFile
    channels: ChannelFile


SCHEMA_FILES: dict[str, type[Model]] = {
    "manifest": Manifest,
    "overview": OverviewFile,
    "search": SearchFile,
    "alloc": AllocationFile,
    "footnotes": FootnoteFile,
    "ham-bands": HamBandsFile,
    "channels": ChannelFile,
    "contract": Contract,
}
