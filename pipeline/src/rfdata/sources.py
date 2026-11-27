"""Source manifest (sources.toml) loading and the `fetch` implementation."""

from __future__ import annotations

import hashlib
import shutil
import sys
import tomllib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

from . import paths

USER_AGENT = "rfdata/0.1 (data pipeline for an RF band reference)"


class FetchError(RuntimeError):
    pass


@dataclass
class Source:
    id: str
    kind: str
    title_sr: str
    title_en: str
    issuer: str
    version: str
    url: str
    sha256: str | None
    supplies: str
    licence: str
    local: str | None = None
    base_url: str | None = None
    parts: list[dict[str, str]] = field(default_factory=list)

    @property
    def cache_path(self) -> Path:
        return paths.CACHE_DIR / "sources" / f"{self.id}.pdf"

    def part_path(self, name: str) -> Path:
        return paths.CACHE_DIR / "efis" / f"{name}.json"

    @property
    def combined_sha256(self) -> str:
        """sha256 recorded in the manifest: file hash, or a hash over the pinned API part hashes."""
        if self.sha256:
            return self.sha256
        joined = "\n".join(f"{p['name']}:{p['sha256']}" for p in sorted(self.parts, key=lambda p: p["name"]))
        return hashlib.sha256(joined.encode()).hexdigest()


def load_sources(path: Path = paths.SOURCES_TOML) -> dict[str, Source]:
    with path.open("rb") as fh:
        raw: dict[str, Any] = tomllib.load(fh)
    out: dict[str, Source] = {}
    for s in raw["source"]:
        if s["id"] in out:
            raise ValueError(f"duplicate source id {s['id']}")
        out[s["id"]] = Source(
            id=s["id"],
            kind=s["kind"],
            title_sr=s["title"]["sr"],
            title_en=s["title"]["en"],
            issuer=s["issuer"],
            version=s["version"],
            url=s["url"],
            sha256=s.get("sha256"),
            supplies=s["supplies"],
            licence=s["licence"],
            local=s.get("local"),
            base_url=s.get("base_url"),
            parts=list(s.get("parts", [])),
        )
    return out


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _download(client: httpx.Client, url: str, dest: Path) -> str:
    tmp = dest.with_suffix(dest.suffix + ".part")
    h = hashlib.sha256()
    with client.stream("GET", url) as resp:
        resp.raise_for_status()
        with tmp.open("wb") as fh:
            for chunk in resp.iter_bytes():
                h.update(chunk)
                fh.write(chunk)
    tmp.replace(dest)
    return h.hexdigest()


def _mismatch(what: str, expected: str, actual: str) -> FetchError:
    return FetchError(
        f"sha256 mismatch for {what}\n  pinned: {expected}\n  actual: {actual}\n"
        "The upstream document changed. Re-validate extraction (golden tests) and update the pin in sources.toml."
    )


def fetch_pdf(client: httpx.Client, src: Source, from_research: bool) -> str:
    assert src.sha256
    dest = src.cache_path
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and sha256_file(dest) == src.sha256:
        return "cached"
    if from_research and src.local:
        local = paths.RESEARCH_SOURCES / src.local
        if local.exists() and sha256_file(local) == src.sha256:
            shutil.copyfile(local, dest)
            return "copied from research/"
    actual = _download(client, src.url, dest)
    if actual != src.sha256:
        bad = dest.with_suffix(".pdf.mismatch")
        dest.replace(bad)
        raise _mismatch(f"{src.id} ({src.url})", src.sha256, actual)
    return "downloaded"


def fetch_api(client: httpx.Client, src: Source, from_research: bool) -> str:
    assert src.base_url
    status: list[str] = []
    for part in src.parts:
        dest = src.part_path(part["name"])
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists() and sha256_file(dest) == part["sha256"]:
            status.append("cached")
            continue
        actual = _download(client, src.base_url + part["path"], dest)
        if actual != part["sha256"]:
            dest.replace(dest.with_suffix(".mismatch"))
            raise _mismatch(f"{src.id}:{part['name']} ({src.base_url}{part['path']})", part["sha256"], actual)
        status.append("downloaded")
    return ", ".join(sorted(set(status)))


def fetch_all(from_research: bool = False) -> None:
    sources = load_sources()
    failures: list[str] = []
    headers = {"User-Agent": USER_AGENT, "Accept": "*/*"}
    with httpx.Client(headers=headers, follow_redirects=True, timeout=120.0) as client:
        for src in sources.values():
            try:
                status = (
                    fetch_pdf(client, src, from_research)
                    if src.kind == "pdf"
                    else fetch_api(client, src, from_research)
                )
                print(f"  {src.id:24s} {status}")
            except (FetchError, httpx.HTTPError) as exc:
                failures.append(f"{src.id}: {exc}")
                print(f"  {src.id:24s} FAILED", file=sys.stderr)
    if failures:
        raise FetchError("fetch failed:\n" + "\n".join(failures))
