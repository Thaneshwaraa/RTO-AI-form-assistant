# RTO AI Form Assistant

An assistant that helps applicants complete Indian RTO (Regional Transport Office)
forms. Upload your ID documents, let OCR read the details, fill any gaps with a chat
assistant, then stamp your data onto the **real official government PDFs** — Form 2
(Driving Licence application, incl. Change of Address) and Form 20 (Application for
Registration of a Motor Vehicle). Nothing is drawn from scratch; the genuine form is
filled at mapped coordinates.

## Stack

- **Backend:** FastAPI + SQLAlchemy (SQLite), PyMuPDF for PDF fill, Tesseract for OCR.
- **Frontend:** Next.js (App Router) + Tailwind.

## Prerequisites

- Python 3.11+
- Node.js 18+
- **Tesseract OCR** (only needed to read images/scans; digital PDFs work without it).
  Windows: `winget install UB-Mannheim.TesseractOCR`, then set `TESSERACT_CMD` in
  `backend/.env` (see `backend/.env.example`).

## Run

**Backend** (http://localhost:8000, docs at `/docs`):

```bash
cd backend
pip install fastapi "uvicorn[standard]" sqlalchemy pydantic-settings python-multipart pymupdf pytesseract pillow
python run.py
```

**Frontend** (http://localhost:3000):

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:3000 and work through **Upload → Assistant → Review →
Generate**. On the Generate step, pick **Form 2** or **Form 20** and download the
filled official PDF (also saved to `backend/generated_forms/`).

## How form filling works

The real form PDFs live in `backend/templates/` alongside a `*_mapping.json` that maps
each application field to an `(x, y)` position on a given page. `pdf_service.py` opens
the real template and overlays the values — so the output is the authentic form. To
adjust placement, edit the mapping JSON (no code change needed).
