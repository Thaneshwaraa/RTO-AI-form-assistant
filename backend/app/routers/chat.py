"""
Chat router — the missing-field assistant.

Base path: /api/chat
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Application
from app.schemas import ChatMessage, ChatReply
from app.services.chat_service import handle_message, missing_fields, next_question

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _get_or_404(db: Session, app_id: int) -> Application:
    app = db.get(Application, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    return app


@router.get("/{app_id}/start", response_model=ChatReply)
def start_chat(app_id: int, db: Session = Depends(get_db)) -> ChatReply:
    """Open the conversation with the first missing-field question."""
    app = _get_or_404(db, app_id)
    field, question = next_question(app)
    return ChatReply(
        reply=question,
        field=field,
        done=field is None,
        missing=missing_fields(app),
        application=app.to_dict(),
    )


@router.post("", response_model=ChatReply)
def send_message(payload: ChatMessage, db: Session = Depends(get_db)) -> ChatReply:
    """Process a user's chat message and advance the missing-field flow."""
    app = _get_or_404(db, payload.application_id)
    result = handle_message(app, payload.message)
    db.commit()
    db.refresh(app)

    return ChatReply(
        reply=result["reply"],
        field=result["field"],
        done=result["done"],
        missing=missing_fields(app),
        application=app.to_dict(),
    )
