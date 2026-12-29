"""Build an Office package from a folder made by unpack.py.

    python scripts/office/pack.py work/ book.xlsx

Nothing is written unless every XML part is well-formed and
[Content_Types].xml covers every part. Parts are stored exactly as edited.
"""

import argparse
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from helpers import rezip

CONTENT_TYPES = "[Content_Types].xml"
CT_NS = "{http://schemas.openxmlformats.org/package/2006/content-types}"


def find_problems(folder: Path) -> list[str]:
    """Return what would stop Office from opening the package."""
    problems = []
    names = []
    for part in sorted(p for p in folder.rglob("*") if p.is_file()):
        name = part.relative_to(folder).as_posix()
        names.append(name)
        if part.suffix.lower() in (".xml", ".rels"):
            try:
                ET.parse(part)
            except ET.ParseError as error:
                problems.append(f"{name}: {error}")
    if CONTENT_TYPES not in names:
        return [*problems, f"{CONTENT_TYPES} is missing"]
    if problems:
        return problems

    types = ET.parse(folder / CONTENT_TYPES).getroot()
    extensions = {e.get("Extension", "").lower() for e in types.iter(f"{CT_NS}Default")}
    overrides = {e.get("PartName", "").lstrip("/").lower() for e in types.iter(f"{CT_NS}Override")}
    present = {name.lower() for name in names}
    for name in names:
        extension = name.rsplit(".", 1)[-1].lower()
        if name != CONTENT_TYPES and name.lower() not in overrides and extension not in extensions:
            problems.append(f"{name}: no content type in {CONTENT_TYPES}")
    problems += [f"{name}: listed in {CONTENT_TYPES} but missing" for name in sorted(overrides - present)]
    return problems


def main() -> int:
    cli = argparse.ArgumentParser(description="Build an Office file from an unpacked folder")
    cli.add_argument("folder", type=Path, help="folder made by unpack.py")
    cli.add_argument("package", type=Path, help="Office file to write; replaced if it exists")
    args = cli.parse_args()
    if not args.folder.is_dir():
        print(f"error: {args.folder} is not a folder", file=sys.stderr)
        return 1
    if args.package.resolve().is_relative_to(args.folder.resolve()):
        print("error: write the package outside the unpacked folder", file=sys.stderr)
        return 1
    problems = find_problems(args.folder)
    if problems:
        print("error: not packed:", *problems, sep="\n  ", file=sys.stderr)
        return 1
    args.package.parent.mkdir(parents=True, exist_ok=True)
    rezip(args.folder, args.package)
    print(f"{args.package} written")
    return 0


if __name__ == "__main__":
    sys.exit(main())
