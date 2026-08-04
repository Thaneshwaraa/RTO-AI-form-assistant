"""
Pydantic request/response models (the API contract).
"""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


# --------------------------------------------------------------------------- #
# Application
# --------------------------------------------------------------------------- #
class ApplicationBase(BaseModel):
    name: Optional[str] = None
    dob: Optional[str] = None
    dl_number: Optional[str] = None
    aadhaar_number: Optional[str] = None
    current_address: Optional[str] = None
    new_address: Optional[str] = None
    new_pincode: Optional[str] = None
    mobile: Optional[str] = None
    email: Optional[str] = None


class ApplicationUpdate(ApplicationBase):
    """All fields optional — used for PATCH-style partial updates."""


class ApplicationOut(ApplicationBase):
    id: int
    status: str
    generated_pdf: Optional[str] = None
    documents: list[str] = Field(default_factory=list)
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


# --------------------------------------------------------------------------- #
# Upload / OCR
# --------------------------------------------------------------------------- #
class OcrResult(BaseModel):
    """Result of running OCR over a single uploaded document."""

    doc_type: str
    filename: str
    extracted: dict[str, Optional[str]]
    raw_text: str
    application: ApplicationOut
    note: Optional[str] = None


# --------------------------------------------------------------------------- #
# Chat
# --------------------------------------------------------------------------- #
class ChatMessage(BaseModel):
    application_id: int
    message: str = ""


class ChatReply(BaseModel):
    reply: str
    field: Optional[str] = None          # field the assistant just asked/filled
    done: bool = False                   # True when nothing is missing
    missing: list[str] = Field(default_factory=list)
    application: ApplicationOut


# --------------------------------------------------------------------------- #
# Validation
# --------------------------------------------------------------------------- #
class ValidationError(BaseModel):
    field: str
    message: str


class ValidationResult(BaseModel):
    valid: bool
    errors: list[ValidationError] = Field(default_factory=list)


# --------------------------------------------------------------------------- #
# Checklist
# --------------------------------------------------------------------------- #
class ChecklistItem(BaseModel):
    key: str
    label: str
    done: bool


class ChecklistResult(BaseModel):
    items: list[ChecklistItem]


# --------------------------------------------------------------------------- #
# PDF
# --------------------------------------------------------------------------- #
class PdfGenerateResult(BaseModel):
    success: bool
    filename: str
    download_url: str
    application: ApplicationOut
