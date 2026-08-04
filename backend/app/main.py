"""
FastAPI application entrypoint.

Mounts all routers, configures CORS for the Next.js frontend, and creates the
SQLite tables on startup.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routers import applications, chat, pdf, upload


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create tables + runtime dirs on startup."""
    settings.ensure_dirs()
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Free, offline RTO Address-Change form assistant (OCR + chat + PDF).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Routers ----
app.include_router(applications.router)
app.include_router(upload.router)
app.include_router(chat.router)
app.include_router(pdf.router)


@app.get("/", tags=["health"])
def root() -> dict:
    return {
        "app": settings.app_name,
        "version": settings.app_version,
        "status": "ok",
        "docs": "/docs",
    }


@app.get("/api/health", tags=["health"])
def health() -> dict:
    return {"status": "healthy"}
