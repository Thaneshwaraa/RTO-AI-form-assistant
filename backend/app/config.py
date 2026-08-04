"""
Application configuration.

All settings are read from environment variables (optionally a local `.env`
file) with sensible free-to-run defaults so the project works out of the box.
"""

from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/  (this file lives in backend/app/config.py)
BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Central settings object, importable as `from app.config import settings`."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ---- App ----
    app_name: str = "RTO AI Form Assistant"
    app_version: str = "1.0.0"

    # ---- Database ----
    database_url: str = f"sqlite:///{BASE_DIR / 'rto_assistant.db'}"

    # ---- CORS ----
    # Comma-separated list of allowed origins.
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # ---- OCR ----
    # Absolute path to the tesseract binary. Empty => rely on system PATH.
    tesseract_cmd: str = ""

    # ---- Filesystem ----
    upload_dir: Path = BASE_DIR / "uploads"
    generated_dir: Path = BASE_DIR / "generated_forms"
    template_dir: Path = BASE_DIR / "templates"
    sample_data_dir: Path = BASE_DIR / "sample_data"

    @property
    def cors_origin_list(self) -> list[str]:
        """CORS origins as a clean list."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def ensure_dirs(self) -> None:
        """Create runtime directories if they do not exist yet."""
        for d in (self.upload_dir, self.generated_dir, self.template_dir):
            d.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_dirs()
