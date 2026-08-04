"""
Applications router — CRUD + validation + checklist + seeding.

Base path: /api/applications
"""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Application
from app.schemas import (
    ApplicationOut,
    ApplicationUpdate,
    ChecklistItem,
    ChecklistResult,
    ValidationError,
    ValidationResult,
)
from app.services.validation_service import validate_application

router = APIRouter(prefix="/api/applications", tags=["applications"])


def _get_or_404(db: Session, app_id: int) -> Application:
    app = db.get(Application, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app


@router.post("", response_model=ApplicationOut, status_code=201)
def create_application(db: Session = Depends(get_db)) -> ApplicationOut:
    """Create a new blank draft application (called by 'Start Form')."""
    app = Application(status="draft")
    db.add(app)
    db.commit()
    db.refresh(app)
    return ApplicationOut(**app.to_dict())


@router.get("", response_model=list[ApplicationOut])
def list_applications(db: Session = Depends(get_db)) -> list[ApplicationOut]:
    """List all applications (newest first)."""
    apps = db.query(Application).order_by(Application.id.desc()).all()
    return [ApplicationOut(**a.to_dict()) for a in apps]


@router.get("/{app_id}", response_model=ApplicationOut)
def get_application(app_id: int, db: Session = Depends(get_db)) -> ApplicationOut:
    """Fetch a single application by id."""
    app = _get_or_404(db, app_id)
    return ApplicationOut(**app.to_dict())


@router.put("/{app_id}", response_model=ApplicationOut)
def update_application(
    app_id: int, payload: ApplicationUpdate, db: Session = Depends(get_db)
) -> ApplicationOut:
    """Partial update — only provided (non-null) fields are written."""
    app = _get_or_404(db, app_id)
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(app, key, value)
    db.commit()
    db.refresh(app)
    return ApplicationOut(**app.to_dict())


@router.delete("/{app_id}", status_code=204)
def delete_application(app_id: int, db: Session = Depends(get_db)) -> None:
    """Delete an application and its documents."""
    app = _get_or_404(db, app_id)
    db.delete(app)
    db.commit()


@router.get("/{app_id}/validate", response_model=ValidationResult)
def validate(app_id: int, db: Session = Depends(get_db)) -> ValidationResult:
    """Run all validation rules and return field-level errors."""
    app = _get_or_404(db, app_id)
    errors = validate_application(app)
    return ValidationResult(
        valid=not errors,
        errors=[ValidationError(**e) for e in errors],
    )


@router.get("/{app_id}/checklist", response_model=ChecklistResult)
def checklist(app_id: int, db: Session = Depends(get_db)) -> ChecklistResult:
    """Document checklist status: Aadhaar, Driving Licence, Passport Photo."""
    app = _get_or_404(db, app_id)
    uploaded = {d.doc_type for d in app.documents}
    items = [
        ChecklistItem(key="aadhaar", label="Aadhaar", done="aadhaar" in uploaded),
        ChecklistItem(key="dl", label="Driving Licence", done="dl" in uploaded),
        ChecklistItem(key="photo", label="Passport Photo", done="photo" in uploaded),
    ]
    return ChecklistResult(items=items)


@router.post("/seed", response_model=ApplicationOut, status_code=201)
def seed_sample(db: Session = Depends(get_db)) -> ApplicationOut:
    """Create an application pre-filled from sample_data/sample_application.json."""
    sample_path = settings.sample_data_dir / "sample_application.json"
    with open(sample_path, encoding="utf-8") as fh:
        data = json.load(fh)
    data.pop("_comment", None)

    app = Application(status="draft", **data)
    db.add(app)
    db.commit()
    db.refresh(app)
    return ApplicationOut(**app.to_dict())
