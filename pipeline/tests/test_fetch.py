"""`fetch` must fail loudly on a sha256 mismatch and accept a matching file."""

from __future__ import annotations

import hashlib
from pathlib import Path

import httpx
import pytest

from rfdata import paths, sources
from rfdata.sources import FetchError, Source, fetch_pdf, load_sources


def _src(sha: str) -> Source:
    return Source(
        id="t", kind="pdf", title_sr="t", title_en="t", issuer="x", version="1", url="https://example.invalid/t.pdf",
        sha256=sha, supplies="s", licence="l",
    )  # fmt: skip


def _client(body: bytes) -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(lambda req: httpx.Response(200, content=body)))


def test_matching_hash_downloads(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(paths, "CACHE_DIR", tmp_path)
    body = b"%PDF-1.7 fake"
    assert fetch_pdf(_client(body), _src(hashlib.sha256(body).hexdigest()), False) == "downloaded"
    assert fetch_pdf(_client(b"unused"), _src(hashlib.sha256(body).hexdigest()), False) == "cached"


def test_mismatch_fails_loudly_and_prints_both_hashes(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(paths, "CACHE_DIR", tmp_path)
    pinned = "0" * 64
    with pytest.raises(FetchError) as exc:
        fetch_pdf(_client(b"changed upstream"), _src(pinned), False)
    msg = str(exc.value)
    assert pinned in msg
    assert hashlib.sha256(b"changed upstream").hexdigest() in msg
    assert not (tmp_path / "sources" / "t.pdf").exists()  # the bad file is not left behind as a valid cache entry


def test_sources_manifest_is_complete() -> None:
    srcs = load_sources()
    assert len(srcs) == 14
    for s in srcs.values():
        assert s.url.startswith("https://")
        if s.kind == "pdf":
            assert s.sha256 and len(s.sha256) == 64
        else:
            assert len(s.parts) == 4 and all(len(p["sha256"]) == 64 for p in s.parts)
    assert sources.sha256_file(Path(__file__)) != ""


def test_sources_md_lists_every_source() -> None:
    text = (paths.REPO_ROOT / "SOURCES.md").read_text(encoding="utf-8")
    for s in load_sources().values():
        assert s.url in text, s.id
        assert f"`{s.id}`" in text, s.id
    assert "Acknowledgements" in text and "Licensing notes" in text and "#5" in text
