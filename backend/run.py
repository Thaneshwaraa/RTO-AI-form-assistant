"""
Convenience entrypoint: `python run.py`

Starts the FastAPI app with Uvicorn on http://localhost:8000
with auto-reload for development.
"""

import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )
