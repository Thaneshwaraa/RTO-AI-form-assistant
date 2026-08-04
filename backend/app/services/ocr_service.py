"""
OCR service — extract structured fields from uploaded documents.

Pipeline:
  file  ->  image(s)  ->  Tesseract text  ->  regex/heuristic parsing

Supports:
  * Images (jpg/jpeg/png/tif/bmp) via Pillow
  * PDFs — rendered to images with PyMuPDF, then OCR'd

Everything here is free/open-source (Tesseract + Pillow + PyMuPDF).
"""

from __future__ import annotations

import functools
import io
import re
from pathlib import Path

import fitz  # PyMuPDF
import pytesseract
from PIL import Image

from app.config import settings

# Point pytesseract at a specific binary if one was configured.
if settings.tesseract_cmd:
    pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd


@functools.lru_cache(maxsize=1)
def tesseract_available() -> bool:
    """
    True if the Tesseract binary can actually be invoked.

    OCR of images/scans needs this native binary. When it is missing we degrade
    gracefully (skip image OCR) instead of crashing the request — digital PDFs
    with embedded text still work fine without it.
    """
    try:
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False


# --------------------------------------------------------------------------- #
# Text extraction (file -> raw OCR text)
# --------------------------------------------------------------------------- #
def _image_to_text(image: Image.Image) -> str:
    """Run Tesseract on a single PIL image (no-op if Tesseract isn't installed)."""
    if not tesseract_available():
        return ""
    # Convert to grayscale — improves accuracy on ID cards.
    gray = image.convert("L")
    try:
        return pytesseract.image_to_string(gray)
    except pytesseract.TesseractError:  # pragma: no cover - corrupt/edge inputs
        return ""


def _pdf_to_text(path: Path) -> str:
    """Grab embedded PDF text, and OCR rendered pages when Tesseract is available."""
    texts: list[str] = []
    can_ocr = tesseract_available()
    with fitz.open(path) as doc:
        for page in doc:
            # First try any real embedded text (fast, perfectly accurate, no OCR).
            embedded = page.get_text().strip()
            if embedded:
                texts.append(embedded)
            # Also OCR a rendered image to catch scanned pages.
            if can_ocr:
                pix = page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                texts.append(_image_to_text(img))
    return "\n".join(texts)


def extract_text(path: str | Path) -> str:
    """Extract raw text from any supported document (never raises on missing OCR)."""
    path = Path(path)
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        return _pdf_to_text(path)
    image = Image.open(path)
    return _image_to_text(image)


# --------------------------------------------------------------------------- #
# Field parsing (raw text -> structured fields)
# --------------------------------------------------------------------------- #

# 12-digit Aadhaar, usually printed as "1234 5678 9012".
_AADHAAR_RE = re.compile(r"\b(\d{4}\s?\d{4}\s?\d{4})\b")

# Indian DL numbers vary by state, e.g. "TN07 20180001234" / "MH1420110012345".
_DL_RE = re.compile(r"\b([A-Z]{2}[-\s]?\d{2}[-\s]?\d{4,11})\b")

# Dates like 01/02/1990, 01-02-1990, 01.02.1990
_DOB_RE = re.compile(r"\b(\d{2}[/\-.]\d{2}[/\-.]\d{4})\b")

# 6-digit PIN code
_PIN_RE = re.compile(r"\b(\d{6})\b")

# Common noise words we never want to treat as a person's name.
_NAME_STOPWORDS = {
    "GOVERNMENT", "INDIA", "UNIQUE", "IDENTIFICATION", "AUTHORITY",
    "DRIVING", "LICENCE", "LICENSE", "TRANSPORT", "DEPARTMENT",
    "AADHAAR", "MALE", "FEMALE", "DOB", "YEAR", "BIRTH", "ADDRESS",
}


def _clean(text: str) -> str:
    return re.sub(r"[ \t]+", " ", text).strip()


def _find_name(lines: list[str]) -> str | None:
    """
    Heuristic name detection: look for a line that follows a "Name" label,
    otherwise the first mostly-alphabetic line without stopwords.
    """
    for i, line in enumerate(lines):
        if re.search(r"\bname\b", line, re.IGNORECASE):
            # Name may be on the same line ("Name: John Doe") or the next line.
            after = re.sub(r".*name[:\s]*", "", line, flags=re.IGNORECASE).strip()
            candidate = after or (lines[i + 1].strip() if i + 1 < len(lines) else "")
            if _looks_like_name(candidate):
                return _titlecase(candidate)

    for line in lines:
        if _looks_like_name(line):
            return _titlecase(line)
    return None


def _looks_like_name(line: str) -> bool:
    line = line.strip()
    if not (3 <= len(line) <= 40):
        return False
    words = line.split()
    if not (1 < len(words) <= 4):
        return False
    if any(w.upper() in _NAME_STOPWORDS for w in words):
        return False
    # Mostly alphabetic (allow spaces and dots).
    letters = sum(c.isalpha() for c in line)
    return letters / max(len(line), 1) > 0.7


def _titlecase(text: str) -> str:
    return " ".join(w.capitalize() for w in text.split())


def _find_address(lines: list[str]) -> str | None:
    """Grab the block of text following an 'Address' label."""
    for i, line in enumerate(lines):
        if re.search(r"\baddress\b", line, re.IGNORECASE):
            after = re.sub(r".*address[:\s]*", "", line, flags=re.IGNORECASE).strip()
            block = [after] if after else []
            # Collect up to 3 subsequent lines as the address body.
            for nxt in lines[i + 1 : i + 4]:
                if nxt.strip():
                    block.append(nxt.strip())
            joined = ", ".join(p for p in block if p)
            return joined or None
    return None


def parse_fields(text: str, doc_type: str) -> dict[str, str | None]:
    """
    Parse OCR text into the fields relevant for a given document type.

    Returns a dict with any of: name, dob, address, dl_number, aadhaar_number.
    Missing values are simply absent.
    """
    text = _clean(text)
    lines = [ln for ln in (l.strip() for l in text.splitlines()) if ln]

    result: dict[str, str | None] = {}

    # Name & DOB & address are common to both document types.
    name = _find_name(lines)
    if name:
        result["name"] = name

    dob = _DOB_RE.search(text)
    if dob:
        result["dob"] = dob.group(1).replace("-", "/").replace(".", "/")

    address = _find_address(lines)
    if address:
        result["address"] = address

    if doc_type == "aadhaar":
        m = _AADHAAR_RE.search(text)
        if m:
            digits = re.sub(r"\s", "", m.group(1))
            result["aadhaar_number"] = f"{digits[0:4]} {digits[4:8]} {digits[8:12]}"

    if doc_type == "dl":
        m = _DL_RE.search(text.upper())
        if m:
            result["dl_number"] = re.sub(r"[\s-]", "", m.group(1))

    return result


def run_ocr(path: str | Path, doc_type: str) -> tuple[dict[str, str | None], str]:
    """
    Convenience wrapper: extract text and parse fields in one call.

    Returns (parsed_fields, raw_text).
    """
    raw = extract_text(path)
    fields = parse_fields(raw, doc_type)
    return fields, raw
