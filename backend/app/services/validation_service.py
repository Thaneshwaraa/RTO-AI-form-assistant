"""
Validation service.

Central place for all business rules so both the /validate endpoint and the
PDF generator use the same checks. Returns clear, field-level error messages.
"""

from __future__ import annotations

import re

from app.models import Application

_PIN_RE = re.compile(r"^\d{6}$")
_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")            # Indian mobile numbers
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_DATE_RE = re.compile(r"^\d{2}/\d{2}/\d{4}$")        # DD/MM/YYYY
_AADHAAR_RE = re.compile(r"^\d{4}\s?\d{4}\s?\d{4}$")


def _is_blank(value: str | None) -> bool:
    return value is None or not str(value).strip()


def _valid_date(value: str) -> bool:
    """DD/MM/YYYY with a plausible day/month range."""
    if not _DATE_RE.match(value):
        return False
    day, month, year = (int(p) for p in value.split("/"))
    return 1 <= day <= 31 and 1 <= month <= 12 and 1900 <= year <= 2100


def validate_application(app: Application) -> list[dict[str, str]]:
    """
    Validate an application record.

    Returns a list of {"field", "message"} dicts — empty means valid.
    """
    errors: list[dict[str, str]] = []

    def add(field: str, message: str) -> None:
        errors.append({"field": field, "message": message})

    # ---- Required fields ----
    if _is_blank(app.name):
        add("name", "Name is required.")
    if _is_blank(app.new_address):
        add("new_address", "New address is required.")
    if _is_blank(app.current_address):
        add("current_address", "Current address is required.")
    if _is_blank(app.mobile):
        add("mobile", "Mobile number is required.")

    # ---- DL number must not be empty ----
    if _is_blank(app.dl_number):
        add("dl_number", "Driving Licence number cannot be empty.")

    # ---- PIN code ----
    if _is_blank(app.new_pincode):
        add("new_pincode", "PIN code is required.")
    elif not _PIN_RE.match(str(app.new_pincode).strip()):
        add("new_pincode", "PIN code must be exactly 6 digits.")

    # ---- Date format (DOB) ----
    if not _is_blank(app.dob) and not _valid_date(str(app.dob).strip()):
        add("dob", "Date of birth must be in DD/MM/YYYY format.")

    # ---- Mobile format ----
    if not _is_blank(app.mobile) and not _MOBILE_RE.match(str(app.mobile).strip()):
        add("mobile", "Mobile must be a valid 10-digit Indian number.")

    # ---- Email format (optional but validated if present) ----
    if not _is_blank(app.email) and not _EMAIL_RE.match(str(app.email).strip()):
        add("email", "Email address is not valid.")

    # ---- Aadhaar format (optional but validated if present) ----
    if not _is_blank(app.aadhaar_number) and not _AADHAAR_RE.match(
        str(app.aadhaar_number).strip()
    ):
        add("aadhaar_number", "Aadhaar must be 12 digits.")

    return errors


def is_valid(app: Application) -> bool:
    return not validate_application(app)
