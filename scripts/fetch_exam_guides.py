"""Download AWS's official exam guide PDFs into docs/syllabus/pdfs/ (git-ignored).

The guides belong to AWS, so they are not committed; this script fetches the current versions
straight from docs.aws.amazon.com, using the URLs in
frontend/src/features/roadmaps/data/certifications.json.

    py -I scripts\\fetch_exam_guides.py            # every certification
    py -I scripts\\fetch_exam_guides.py SAA-C03    # only the codes given
"""

from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "frontend" / "src" / "features" / "roadmaps" / "data" / "certifications.json"
OUT_DIR = ROOT / "docs" / "syllabus" / "pdfs"
ALLOWED_PREFIX = "https://docs.aws.amazon.com/pdfs/aws-certification/"
TIMEOUT_SECONDS = 60


def load_catalog() -> list[dict[str, str]]:
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    return [
        {"code": c["code"], "name": c["name"], "pdfUrl": c["pdfUrl"]} for c in data["certifications"]
    ]


def download(url: str, target: Path) -> int:
    if not url.startswith(ALLOWED_PREFIX):
        raise ValueError(f"not an official AWS exam guide URL: {url}")
    request = urllib.request.Request(url, headers={"User-Agent": "aws-roadmaps-fetch-exam-guides"})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310
        body = response.read()
    if not body.startswith(b"%PDF"):
        raise ValueError(f"{url} did not return a PDF")
    target.write_bytes(body)
    return len(body)


def main(codes: list[str]) -> int:
    wanted = {code.upper() for code in codes}
    certifications = [c for c in load_catalog() if not wanted or c["code"] in wanted]
    if not certifications:
        print(f"No certification matches {', '.join(sorted(wanted))}.")
        return 1
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    failures = 0
    for cert in certifications:
        target = OUT_DIR / f"{cert['code'].lower()}.pdf"
        try:
            size = download(cert["pdfUrl"], target)
        except (OSError, ValueError) as error:
            failures += 1
            print(f"FAILED {cert['code']}: {error}")
            continue
        print(f"{cert['code']}  {size // 1024:>5} KB  {target.relative_to(ROOT)}  ({cert['name']})")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
