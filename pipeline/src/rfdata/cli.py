"""`rfdata` command line: fetch | extract | build | validate | all."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence

from . import DATA_VERSION


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rfdata", description="Serbia RF Bands data pipeline")
    sub = parser.add_subparsers(dest="cmd", required=True)
    for name, help_ in (
        ("fetch", "download sources into .cache/ and verify their sha256 pins"),
        ("all", "fetch, extract, build, validate"),
    ):
        p = sub.add_parser(name, help=help_)
        p.add_argument(
            "--from-research",
            action="store_true",
            help="copy a source from research/sources/ when a file with the pinned sha256 exists there (offline dev)",
        )
    sub.add_parser("extract", help="pinned sources -> intermediate JSON in .cache/extract/")
    sub.add_parser("build", help="intermediate JSON + manual/*.yaml -> apps/web/public/data/v1 and schema/")
    sub.add_parser("validate", help="check invariants of the emitted data and write report.md")
    args = parser.parse_args(argv)

    # imports are local so `rfdata --help` stays instant
    from .build import emit_with_info
    from .extract import run_extract
    from .sources import FetchError, fetch_all
    from .validate import run_validate

    try:
        if args.cmd in ("fetch", "all"):
            print("fetch")
            fetch_all(from_research=args.from_research)
        if args.cmd in ("extract", "all"):
            print("extract")
            run_extract()
        if args.cmd in ("build", "all"):
            print("build")
            emit_with_info()
        if args.cmd in ("validate", "all"):
            print("validate")
            errors = run_validate()
            if errors:
                print(f"validation FAILED with {len(errors)} error(s):", file=sys.stderr)
                for e in errors:
                    print(f"  - {e}", file=sys.stderr)
                return 1
            print(f"data v{DATA_VERSION} valid; see pipeline/report.md")
    except FetchError as exc:
        print(str(exc), file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
