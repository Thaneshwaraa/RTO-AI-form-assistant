"""
Upload router — accept a document, run OCR, populate the application.

Base path: /api/upload
"""

from __future__ import annotations

import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Application, Document
from app.schemas import OcrResult
from app.services.ocr_service import run_ocr, tesseract_available

router = APIRouter(prefix="/api/upload", tags=["upload"])

_ALLOWED_TYPES = {"dl", "aadhaar", "photo"}
_ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".bmp", ".pdf"}

# OCR fields -> Application attributes. Only fill attrs that are still empty.
_FIELD_TO_ATTR = {
    "name": "name",
    "dob": "dob",
    "address": "current_address",
    "dl_number": "dl_number",
    "aadhaar_number": "aadhaar_number",
}


def _save_upload(file: UploadFile, doc_type: str) -> Path:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in _ALLOWED_EXT:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {sorted(_ALLOWED_EXT)}",
        )
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{doc_type}_{uuid.uuid4().hex}{ext}"
    dest = settings.upload_dir / stored_name
    with dest.open("wb") as out:
        shutil.copyfileobj(file.file, out)
    return dest


@router.post("", response_model=OcrResult)
def upload_document(
    application_id: int = Form(...),
    doc_type: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> OcrResult:
    """
    Upload a document (dl | aadhaar | photo), OCR it, and auto-fill the
    application with any newly extracted fields.
    """
    doc_type = doc_type.lower().strip()
    if doc_type not in _ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"doc_type must be one of {sorted(_ALLOWED_TYPES)}",
        )

    app = db.get(Application, application_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    stored_path = _save_upload(file, doc_type)

    # Passport photos are not OCR'd — just recorded for the checklist.
    note: str | None = None
    if doc_type == "photo":
        extracted: dict[str, str | None] = {}
        raw_text = ""
    else:
        extracted, raw_text = run_ocr(stored_path, doc_type)
        # Populate the application (do not overwrite existing user data).
        for field, value in extracted.items():
            attr = _FIELD_TO_ATTR.get(field)
            if attr and value and not getattr(app, attr, None):
                setattr(app, attr, value)
        # If nothing came back because the OCR engine is unavailable, say so
        # instead of silently returning an empty result.
        if not raw_text.strip() and not tesseract_available():
            note = (
                "Tesseract OCR isn't installed, so images/scanned files can't be "
                "read automatically. The file was saved — enter the details in the "
                "assistant/review step, or install Tesseract to enable auto-fill."
            )

    # Record (or replace) the document row for this doc_type.
    existing = next((d for d in app.documents if d.doc_type == doc_type), None)
    if existing:
        existing.filename = file.filename or existing.filename
        existing.stored_path = str(stored_path)
        existing.ocr_text = raw_text
    else:
        db.add(
            Document(
                application_id=app.id,
                doc_type=doc_type,
                filename=file.filename or stored_path.name,
                stored_path=str(stored_path),
                ocr_text=raw_text,
            )
        )

    db.commit()
    db.refresh(app)

    return OcrResult(
        doc_type=doc_type,
        filename=file.filename or stored_path.name,
        extracted=extracted,
        raw_text=raw_text[:4000],  # cap payload size
        application=app.to_dict(),
        note=note,
    )
