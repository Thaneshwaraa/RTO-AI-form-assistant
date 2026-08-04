"""
Chat assistant service — 100% rule-based (no paid LLM).

The assistant walks through a fixed set of "missing" fields, asking for one at
a time, parsing the user's free-text answer, and storing it on the application.

This keeps the project completely free to run while still giving a natural
"chat fills the gaps" experience.
"""

from __future__ import annotations

import re

from app.models import Application

# Ordered list of fields the chat can collect, with prompts and parsers.
# Each entry: (field_name, question, parser_fn)
_PIN_RE = re.compile(r"\b(\d{6})\b")
_MOBILE_RE = re.compile(r"\b([6-9]\d{9})\b")
_EMAIL_RE = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")


def _parse_pincode(text: str) -> str | None:
    m = _PIN_RE.search(text)
    return m.group(1) if m else None


def _parse_mobile(text: str) -> str | None:
    digits = re.sub(r"\D", "", text)
    # Handle +91 / leading 0 prefixes.
    if len(digits) > 10:
        digits = digits[-10:]
    m = _MOBILE_RE.fullmatch(digits) or _MOBILE_RE.search(digits)
    return m.group(1) if m else None


def _parse_email(text: str) -> str | None:
    m = _EMAIL_RE.search(text)
    return m.group(0) if m else None


def _parse_text(text: str) -> str | None:
    cleaned = text.strip()
    return cleaned or None


# Field pipeline. The address auto-extracts a PIN into new_pincode too.
_FIELDS: list[dict] = [
    {
        "field": "new_address",
        "question": (
            "What is your NEW address? Please include street, city, state and PIN "
            "code.\n\nExample:\n21 Gandhi Street\nMadurai\nTamil Nadu\n625001"
        ),
        "parser": _parse_text,
    },
    {
        "field": "new_pincode",
        "question": "What is the 6-digit PIN code of your new address?",
        "parser": _parse_pincode,
    },
    {
        "field": "current_address",
        "question": "What is your CURRENT (old) address as printed on your documents?",
        "parser": _parse_text,
    },
    {
        "field": "mobile",
        "question": "What is your 10-digit mobile number?",
        "parser": _parse_mobile,
    },
    {
        "field": "email",
        "question": "What is your email address? (type 'skip' if you don't have one)",
        "parser": _parse_email,
    },
    {
        "field": "name",
        "question": "What is your full name (as per your Driving Licence)?",
        "parser": _parse_text,
    },
]

_FIELD_MAP = {f["field"]: f for f in _FIELDS}


def _is_blank(value) -> bool:
    return value is None or not str(value).strip()


def missing_fields(app: Application) -> list[str]:
    """Fields (in pipeline order) that are still empty. Email is optional."""
    missing = []
    for f in _FIELDS:
        name = f["field"]
        if name == "email":
            continue  # optional — never blocks completion
        if _is_blank(getattr(app, name, None)):
            missing.append(name)
    return missing


def next_question(app: Application) -> tuple[str | None, str]:
    """Return (field_name, question) for the next missing field, or (None, done)."""
    missing = missing_fields(app)
    if not missing:
        return None, (
            "🎉 All required information is collected! You can now review your "
            "details and generate the PDF."
        )
    field = missing[0]
    return field, _FIELD_MAP[field]["question"]


def handle_message(app: Application, message: str) -> dict:
    """
    Process one user message.

    Strategy: figure out which field we're currently asking for, parse the
    answer into it, then advance to the next missing field.

    Returns a dict with keys: reply, field, done, filled_field, value.
    """
    message = (message or "").strip()

    # Determine the field currently being requested (first missing one).
    current_field, _question = next_question(app)

    filled_field = None
    filled_value = None

    # If there is a field to fill and the user actually said something, parse it.
    if current_field and message and message.lower() not in {"skip", "none", "-"}:
        spec = _FIELD_MAP[current_field]
        parsed = spec["parser"](message)
        if parsed:
            setattr(app, current_field, parsed)
            filled_field = current_field
            filled_value = parsed

            # Bonus: if the new_address contained a PIN and pincode is empty,
            # auto-fill new_pincode so we don't ask twice.
            if current_field == "new_address" and _is_blank(app.new_pincode):
                pin = _parse_pincode(message)
                if pin:
                    app.new_pincode = pin
        else:
            # Could not parse — re-ask the same field with a hint.
            return {
                "reply": (
                    f"Sorry, I couldn't read a valid value there. "
                    f"{spec['question']}"
                ),
                "field": current_field,
                "done": False,
                "filled_field": None,
                "value": None,
            }

    # Handle explicit skip for optional email.
    if current_field == "email" and message.lower() in {"skip", "none", "-"}:
        app.email = app.email or ""

    # Advance to the next missing field.
    next_field, question = next_question(app)
    done = next_field is None

    if filled_field:
        prefix = f"Got it — saved your {filled_field.replace('_', ' ')}. "
    else:
        prefix = ""

    return {
        "reply": prefix + question,
        "field": next_field,
        "done": done,
        "filled_field": filled_field,
        "value": filled_value,
    }
