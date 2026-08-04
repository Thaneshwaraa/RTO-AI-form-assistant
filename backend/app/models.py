"""
SQLite table definitions (SQLAlchemy ORM).

Two tables:
- `applications` : one RTO address-change application (the working record).
- `documents`    : uploaded documents linked to an application (with OCR text).
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Application(Base):
    """A single RTO Address-Change application draft."""

    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    # ---- Identity (mostly OCR-filled) ----
    name: Mapped[str | None] = mapped_column(String(200))
    dob: Mapped[str | None] = mapped_column(String(20))          # DD/MM/YYYY
    dl_number: Mapped[str | None] = mapped_column(String(40))
    aadhaar_number: Mapped[str | None] = mapped_column(String(20))

    # ---- Addresses ----
    current_address: Mapped[str | None] = mapped_column(Text)
    new_address: Mapped[str | None] = mapped_column(Text)
    new_pincode: Mapped[str | None] = mapped_column(String(10))

    # ---- Contact (chat-filled) ----
    mobile: Mapped[str | None] = mapped_column(String(15))
    email: Mapped[str | None] = mapped_column(String(120))

    # ---- Workflow ----
    status: Mapped[str] = mapped_column(String(30), default="draft")
    generated_pdf: Mapped[str | None] = mapped_column(String(255))

    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, onupdate=_utcnow
    )

    documents: Mapped[list["Document"]] = relationship(
        back_populates="application",
        cascade="all, delete-orphan",
    )

    def to_dict(self) -> dict:
        """Serialize to a plain dict (used by API responses)."""
        return {
            "id": self.id,
            "name": self.name,
            "dob": self.dob,
            "dl_number": self.dl_number,
            "aadhaar_number": self.aadhaar_number,
            "current_address": self.current_address,
            "new_address": self.new_address,
            "new_pincode": self.new_pincode,
            "mobile": self.mobile,
            "email": self.email,
            "status": self.status,
            "generated_pdf": self.generated_pdf,
            "documents": [d.doc_type for d in self.documents],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Document(Base):
    """An uploaded supporting document (DL / Aadhaar / photo) + its OCR text."""

    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )

    doc_type: Mapped[str] = mapped_column(String(30))     # dl | aadhaar | photo
    filename: Mapped[str] = mapped_column(String(255))
    stored_path: Mapped[str] = mapped_column(String(500))
    ocr_text: Mapped[str | None] = mapped_column(Text)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    application: Mapped["Application"] = relationship(back_populates="documents")
