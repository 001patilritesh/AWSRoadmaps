"""Import AWS service icons for the roadmaps from the official AWS Architecture Icons deck.

AWS publishes its architecture icons as a PowerPoint toolkit (a .zip with a light- and a
dark-background .pptx). Each icon slide holds the icons as SVG pictures with their service name
in a text box just below. This script reads the light-background deck, pairs every picture with
its label, and writes the icon of every service named in the roadmap JSON files to
``frontend/public/aws-icons/<icon>.svg``.

Usage (from the repo root; standard library only)::

    python -I scripts/import_aws_icons.py <toolkit.zip | deck.pptx> [--list [TEXT]]

A service is matched by its ``name`` in the roadmap JSON (``"AWS Step Functions"``), compared
without the vendor prefix, punctuation or a trailing "(Amazon X)". Names the deck spells
differently go in ``frontend/src/features/roadmaps/data/icon-labels.json`` as
``{"<icon>": "<label in the deck>"}``, or ``null`` for a service the deck has no icon for (the script
skips it: it keeps a hand-added ``<icon>.svg``, such as ``sam.svg``, or else its lettered tile).
``--list`` prints the deck's labels (those containing TEXT) to find the right one.
Service icons are preferred over the smaller resource icons with the same label.
"""

from __future__ import annotations

import argparse
import io
import json
import re
import sys
import zipfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from xml.etree import ElementTree as ET

REPO = Path(__file__).resolve().parent.parent
ROADMAPS_DIR = REPO / "frontend" / "src" / "features" / "roadmaps" / "data"
LABELS_FILE = ROADMAPS_DIR / "icon-labels.json"
ICONS_DIR = REPO / "frontend" / "public" / "aws-icons"

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "asvg": "http://schemas.microsoft.com/office/drawing/2016/SVG/main",
}
REL_NS = "{http://schemas.openxmlformats.org/package/2006/relationships}"
# A label starts below its icon within this distance and overlaps its centre (EMU; 914400 = 1in).
MAX_LABEL_GAP = 320_000
# Service icons are 0.8in squares in the deck; resource icons are smaller.
SERVICE_ICON_MIN = 600_000


@dataclass(frozen=True)
class Box:
    x: int
    y: int
    w: int
    h: int


@dataclass(frozen=True)
class Icon:
    label: str
    svg: bytes
    size: int
    slide: int


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("source", type=Path, help="the AWS icons toolkit .zip or a .pptx deck")
    parser.add_argument("--list", nargs="?", const="", metavar="TEXT", help="print deck labels")
    args = parser.parse_args()

    catalog = read_catalog(open_deck(args.source))
    if args.list is not None:
        labels = {f"{icon.label}  (slide {icon.slide})" for icon in catalog.values()}
        for line in sorted(labels, key=str.lower):
            if args.list.lower() in line.lower():
                print(line)
        return 0
    return import_icons(catalog)


def import_icons(catalog: dict[str, Icon]) -> int:
    overrides: dict[str, str | None] = json.loads(LABELS_FILE.read_text("utf-8"))
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    missing: list[str] = []
    written = 0
    for icon_id, name in roadmap_services():
        label = overrides.get(icon_id, name)
        if label is None:
            continue  # no icon in the deck: the lettered tile stays
        icon = catalog.get(normalize(label))
        if icon is None:
            missing.append(f"  {icon_id}: {name!r} (looked for {label!r})")
            continue
        if icon.size < SERVICE_ICON_MIN:
            print(f"  note: {icon_id} uses a resource icon ({icon.label!r}, slide {icon.slide})")
        (ICONS_DIR / f"{icon_id}.svg").write_bytes(icon.svg)
        written += 1
    print(f"Wrote {written} icons to {ICONS_DIR.relative_to(REPO)}")
    if missing:
        print("No icon in the deck for:\n" + "\n".join(missing))
        print(f"Add the deck's label to {LABELS_FILE.relative_to(REPO)} (find it with --list).")
        return 1
    return 0


def roadmap_services() -> list[tuple[str, str]]:
    """(icon, name) of every service in every roadmap, each icon once."""
    seen: dict[str, str] = {}
    for path in sorted(ROADMAPS_DIR.glob("*.json")):
        if path == LABELS_FILE:
            continue
        roadmap = json.loads(path.read_text("utf-8"))
        for stage in roadmap["stages"]:
            for service in stage["services"]:
                seen.setdefault(service["icon"], service["name"])
    return list(seen.items())


def open_deck(source: Path) -> zipfile.ZipFile:
    """The light-background deck, from the toolkit .zip or a .pptx given directly."""
    archive = zipfile.ZipFile(source)
    if source.suffix.lower() == ".pptx":
        return archive
    decks = [n for n in archive.namelist() if n.endswith(".pptx") and "__MACOSX" not in n]
    deck = next((n for n in decks if "light" in n.lower()), decks[0] if decks else None)
    if deck is None:
        sys.exit(f"No .pptx deck inside {source}")
    return zipfile.ZipFile(io.BytesIO(archive.read(deck)))


def read_catalog(deck: zipfile.ZipFile) -> dict[str, Icon]:
    """Every labelled icon in the deck by normalized label; the largest wins on duplicates."""
    catalog: dict[str, Icon] = {}
    slides = [n for n in deck.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)]
    for slide in slides:
        number = int(re.findall(r"\d+", slide)[0])
        for icon in read_slide(deck, slide, number):
            for key in keys(icon.label):
                current = catalog.get(key)
                if current is None or icon.size > current.size:
                    catalog[key] = icon
    return catalog


def keys(label: str) -> list[str]:
    """The full name, and the short name in brackets: 'Amazon EC2' finds
    'Amazon Elastic Compute Cloud (Amazon EC2)'."""
    found = [normalize(label)]
    found += [normalize(short) for short in re.findall(r"\((.*?)\)", label)]
    return [key for key in found if key]


def read_slide(deck: zipfile.ZipFile, slide: str, number: int) -> list[Icon]:
    root = ET.fromstring(deck.read(slide))
    rels = slide_rels(deck, slide)
    pictures: list[tuple[Box, str]] = []
    labels: list[tuple[Box, str]] = []
    for element, box in shapes(root):
        if element.tag == f"{{{NS['p']}}}pic":
            blip = element.find(".//asvg:svgBlip", NS)
            if blip is not None:
                pictures.append((box, rels[blip.attrib[f"{{{NS['r']}}}embed"]]))
        elif element.tag == f"{{{NS['p']}}}sp":
            text = " ".join(paragraph_text(p) for p in element.iter(f"{{{NS['a']}}}p")).strip()
            if text:
                labels.append((box, re.sub(r"\s+", " ", text)))
    icons = []
    for box, target in pictures:
        label = label_below(box, labels)
        if label is not None:
            icons.append(Icon(label, deck.read(target), box.w, number))
    return icons


def paragraph_text(paragraph: ET.Element) -> str:
    """The paragraph's runs, with its line breaks as spaces ('AWS Application<br/>Auto Scaling')."""
    parts = []
    for child in paragraph:
        if child.tag == f"{{{NS['a']}}}br":
            parts.append(" ")
        else:
            parts.extend(t.text or "" for t in child.iter(f"{{{NS['a']}}}t"))
    return "".join(parts)


def label_below(icon: Box, labels: list[tuple[Box, str]]) -> str | None:
    centre = icon.x + icon.w // 2
    bottom = icon.y + icon.h
    candidates = [
        (box.y - bottom, text)
        for box, text in labels
        if -icon.h // 4 <= box.y - bottom <= MAX_LABEL_GAP and box.x <= centre <= box.x + box.w
    ]
    return min(candidates)[1] if candidates else None


def shapes(root: ET.Element) -> list[tuple[ET.Element, Box]]:
    """Pictures and text shapes with their boxes on the slide, through nested groups."""
    tree = root.find("p:cSld/p:spTree", NS)
    found: list[tuple[ET.Element, Box]] = []
    if tree is not None:
        walk(tree, (0, 0, 1.0, 1.0), found)
    return found


def walk(
    group: ET.Element, transform: tuple[int, int, float, float], found: list[tuple[ET.Element, Box]]
) -> None:
    dx, dy, sx, sy = transform
    for child in group:
        tag = child.tag.split("}")[1]
        if tag == "grpSp":
            xfrm = child.find("p:grpSpPr/a:xfrm", NS)
            if xfrm is None:
                walk(child, transform, found)
                continue
            off, ext = xfrm.find("a:off", NS), xfrm.find("a:ext", NS)
            ch_off, ch_ext = xfrm.find("a:chOff", NS), xfrm.find("a:chExt", NS)
            if off is None or ext is None or ch_off is None or ch_ext is None:
                walk(child, transform, found)
                continue
            gsx = int(ext.attrib["cx"]) / max(int(ch_ext.attrib["cx"]), 1)
            gsy = int(ext.attrib["cy"]) / max(int(ch_ext.attrib["cy"]), 1)
            gdx = int(off.attrib["x"]) - int(ch_off.attrib["x"]) * gsx
            gdy = int(off.attrib["y"]) - int(ch_off.attrib["y"]) * gsy
            walk(child, (int(dx + gdx * sx), int(dy + gdy * sy), sx * gsx, sy * gsy), found)
        elif tag in ("pic", "sp"):
            xfrm = child.find("p:spPr/a:xfrm", NS)
            off = xfrm.find("a:off", NS) if xfrm is not None else None
            ext = xfrm.find("a:ext", NS) if xfrm is not None else None
            if off is None or ext is None:
                continue
            box = Box(
                int(dx + int(off.attrib["x"]) * sx),
                int(dy + int(off.attrib["y"]) * sy),
                int(int(ext.attrib["cx"]) * sx),
                int(int(ext.attrib["cy"]) * sy),
            )
            found.append((child, box))


def slide_rels(deck: zipfile.ZipFile, slide: str) -> dict[str, str]:
    path = PurePosixPath(slide)
    rels = ET.fromstring(deck.read(str(path.parent / "_rels" / f"{path.name}.rels")))
    targets = {}
    for rel in rels.iter(f"{REL_NS}Relationship"):
        target = PurePosixPath("ppt/slides") / rel.attrib["Target"]
        parts: list[str] = []
        for part in target.parts:
            if part == "..":
                parts.pop()
            else:
                parts.append(part)
        targets[rel.attrib["Id"]] = "/".join(parts)
    return targets


def normalize(label: str) -> str:
    """'Amazon Simple Queue Service (Amazon SQS)' → 'simplequeueservice'."""
    text = re.sub(r"\(.*?\)", "", label.lower())
    text = re.sub(r"^\s*(amazon|aws)\s+", "", text)
    return re.sub(r"[^a-z0-9]", "", text)


if __name__ == "__main__":
    raise SystemExit(main())
