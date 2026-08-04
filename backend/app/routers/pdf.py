"""
PDF router — generate and download the filled Address Change form.

Base path: /api/pdf
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Application
from app.schemas import PdfGenerateResult
from app.services.pdf_service import FORMS, DEFAULT_FORM, generate_pdf
from app.services.validation_service import validate_application

router = APIRouter(prefix="/api/pdf", tags=["pdf"])


def _get_or_404(db: Session, app_id: int) -> Application:
    app = db.get(Application, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app


@router.get("/forms")
def list_forms() -> dict:
    """Which official forms can be filled (key -> filled from the real PDF)."""
    return {"forms": list(FORMS.keys()), "default": DEFAULT_FORM}


@router.post("/{app_id}/generate", response_model=PdfGenerateResult)
def generate(
    app_id: int,
    form: str = DEFAULT_FORM,
    db: Session = Depends(get_db),
) -> PdfGenerateResult:
    """
    Validate, then fill the chosen REAL official form. Blocks generation if the
    application fails validation (returns 422 with the error list).
    """
    if form not in FORMS:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown form '{form}'. Choose one of {list(FORMS)}.",
        )

    app = _get_or_404(db, app_id)

    errors = validate_application(app)
    if errors:
        raise HTTPException(
            status_code=422,
            detail={"message": "Please fix validation errors first.", "errors": errors},
        )

    filename = generate_pdf(app, form)
    app.generated_pdf = filename
    app.status = "generated"
    db.commit()
    db.refresh(app)

    return PdfGenerateResult(
        success=True,
        filename=filename,
        download_url=f"/api/pdf/download/{filename}",
        application=app.to_dict(),
    )


@router.get("/download/{filename}")
def download(filename: str) -> FileResponse:
    """Stream a previously generated PDF as a download."""
    # Prevent path traversal — only allow plain filenames.
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename")

    path = settings.generated_dir / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(
        path,
        media_type="application/pdf",
        filename=filename,
    )
