"""Extract an Office package into a folder so its XML parts can be edited by hand.

    python scripts/office/unpack.py book.xlsx work/

XML parts are indented for reading; text content is left as it is. Parts that
break easily when edited are listed at the end. Rebuild the file with pack.py.
"""

import argparse
import sys
import zipfile
from pathlib import Path

from lxml import etree

from helpers import safe_extract

FRAGILE_PARTS = (
    "vbaProject.bin",
    "/pivotCaches/",
    "/pivotTables/",
    "/slicers/",
    "/slicerCaches/",
    "/connections.xml",
    "/externalLinks/",
    "/activeX/",
)


def indent_xml(part: Path) -> None:
    parser = etree.XMLParser(resolve_entities=False, no_network=True)
    tree = etree.parse(str(part), parser)
    etree.indent(tree, space="  ")
    tree.write(
        str(part),
        encoding=tree.docinfo.encoding or "UTF-8",
        xml_declaration=True,
        standalone=tree.docinfo.standalone,
    )


def unpack(package: Path, folder: Path) -> list[str]:
    """Extract package into folder and return the part names it contains."""
    # Leftovers from an earlier run would end up in the repacked file.
    if folder.exists() and any(folder.iterdir()):
        raise ValueError(f"{folder} is not empty; choose a new folder")
    with zipfile.ZipFile(package) as archive:
        folder.mkdir(parents=True, exist_ok=True)
        safe_extract(archive, folder)
    parts = sorted(p for p in folder.rglob("*") if p.is_file())
    for part in parts:
        if part.suffix.lower() in (".xml", ".rels", ".vml"):
            try:
                indent_xml(part)
            except etree.XMLSyntaxError as error:
                print(f"warning: left unformatted: {part.relative_to(folder)}: {error}", file=sys.stderr)
    return [p.relative_to(folder).as_posix() for p in parts]


def main() -> int:
    cli = argparse.ArgumentParser(description="Extract an Office file for XML editing")
    cli.add_argument("package", type=Path, help=".xlsx, .xlsm, .docx or .pptx file")
    cli.add_argument("folder", type=Path, help="new or empty folder to extract into")
    args = cli.parse_args()
    try:
        names = unpack(args.package, args.folder)
    except (OSError, ValueError, zipfile.BadZipFile) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    print(f"{len(names)} parts extracted to {args.folder}")
    fragile = [n for n in names if any(mark in f"/{n}" for mark in FRAGILE_PARTS)]
    if fragile:
        print("Do not edit these parts by hand:")
        print("\n".join(f"  {name}" for name in fragile))
    return 0


if __name__ == "__main__":
    sys.exit(main())
