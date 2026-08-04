"""
PDF filling service.

We stamp the applicant's data directly onto the REAL official government forms
shipped in `templates/` — nothing is drawn or "generated" from scratch. The
output is the genuine form (Form 2 / Form 20) with the values overlaid at the
coordinates defined in the matching `*_mapping.json`.

Supported forms (see FORMS below):
- form2  : Form 2  — Driving Licence application (incl. Change of Address).
- form20 : Form 20 — Application for Registration of a Motor Vehicle.
"""

from __future__ import annotations

import json
from datetime import date, datetime
from pathlib import Path

import fitz  # PyMuPDF

from app.config import settings
from app.models import Application

_DARK = (0.10, 0.10, 0.35)  # dark ink-blue, so overlaid text reads as "filled in"

# Registry of fillable forms -> their mapping file.
FORMS: dict[str, str] = {
    "form2": "form2_mapping.json",
    "form20": "form20_mapping.json",
}
DEFAULT_FORM = "form2"


def _load_mapping(form_key: str) -> dict:
    """Load the coordinate mapping for a given form key."""
    if form_key not in FORMS:
        raise ValueError(f"Unknown form '{form_key}'. Choose one of {list(FORMS)}.")
    path = settings.template_dir / FORMS[form_key]
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def _age_from_dob(dob: str | None) -> str:
    """Derive integer age (years) from a DD/MM/YYYY date of birth string."""
    if not dob:
        return ""
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d"):
        try:
            born = datetime.strptime(dob.strip(), fmt).date()
            break
        except ValueError:
            continue
    else:
        return ""
    today = date.today()
    years = today.year - born.year - ((today.month, today.day) < (born.month, born.day))
    return str(years) if years >= 0 else ""


def _app_values(app: Application) -> dict[str, str]:
    """Flatten an Application into the string values referenced by the mappings."""
    today = datetime.now().strftime("%d/%m/%Y")
    return {
        "name": app.name or "",
        "dob": app.dob or "",
        "age": _age_from_dob(app.dob),
        "dl_number": app.dl_number or "",
        "aadhaar_number": app.aadhaar_number or "",
        "current_address": app.current_address or "",
        "new_address": app.new_address or "",
        "new_pincode": app.new_pincode or "",
        "mobile": app.mobile or "",
        "email": app.email or "",
        "date": today,
    }


def _stamp(page: "fitz.Page", cfg: dict, text: str) -> None:
    """Place a single value onto the page per its (x, y[, multiline]) config."""
    x, y = cfg["x"], cfg["y"]
    size = cfg.get("size", 10)
    if cfg.get("multiline"):
        w = cfg.get("width", 200)
        h = cfg.get("height", 40)
        page.insert_textbox(
            fitz.Rect(x, y, x + w, y + h),
            text, fontsize=size, color=_DARK, fontname="Helvetica",
        )
    else:
        page.insert_text((x, y), text, fontsize=size,
                         color=_DARK, fontname="Helvetica-Bold")


def _fill(doc: "fitz.Document", mapping: dict, values: dict[str, str]) -> None:
    """Overlay all fixed marks and data values onto the open template document."""
    # Fixed marks (e.g. ticking the selected service checkbox).
    for mark in mapping.get("marks", []):
        page = doc[mark.get("page", 0)]
        page.insert_text(
            (mark["x"], mark["y"]), mark.get("text", "X"),
            fontsize=mark.get("size", 11), color=_DARK, fontname="Helvetica-Bold",
        )
    # Data-driven fields.
    for field, cfg in mapping.get("fields", {}).items():
        text = values.get(field, "")
        if not text:
            continue
        _fill_page = doc[cfg.get("page", 0)]
        _stamp(_fill_page, cfg, text)


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #
def generate_pdf(app: Application, form_key: str = DEFAULT_FORM) -> str:
    """
    Fill the chosen REAL official form for an application and save it.

    Returns the saved filename (inside settings.generated_dir).
    """
    mapping = _load_mapping(form_key)
    values = _app_values(app)

    template_path = settings.template_dir / mapping["template"]
    if not template_path.exists():
        raise FileNotFoundError(f"Template PDF missing: {template_path}")

    doc = fitz.open(template_path)
    _fill(doc, mapping, values)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_name = (app.name or "applicant").strip().replace(" ", "_").lower() or "applicant"
    filename = f"{form_key}_{safe_name}_{app.id}_{timestamp}.pdf"

    settings.generated_dir.mkdir(parents=True, exist_ok=True)
    out_path = settings.generated_dir / filename
    doc.save(out_path)
    doc.close()
    return filename
