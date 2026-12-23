"""CareVoyage AI service.

Stateless helper for the backend. It has no database, keeps nothing and is not reachable from the internet.
"""

import logging
import time

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.dependencies import SettingsDep, require_internal_token
from app.routers import assistant, discovery, documents, drafting
from app.schemas import Health
from app.services import ocr

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
# Request lines of the HTTP client are noise here, and nobody needs them next to patient-related work
for noisy in ("httpx", "httpx2"):
    logging.getLogger(noisy).setLevel(logging.WARNING)
log = logging.getLogger("carevoyage.ai")

_production = get_settings().environment == "production"
app = FastAPI(
    title="CareVoyage AI service",
    version="1.0.0",
    docs_url=None if _production else "/docs",
    redoc_url=None,
    openapi_url=None if _production else "/openapi.json",
)

for router in (assistant.router, discovery.router, drafting.router, documents.router):
    app.include_router(router, dependencies=[Depends(require_internal_token)])


@app.middleware("http")
async def limit_and_log(request: Request, call_next):
    """Refuses oversized bodies early and logs the outcome, never the content."""
    length = request.headers.get("content-length", "")
    if length.isdigit() and int(length) > get_settings().max_upload_bytes + 100_000:
        return JSONResponse({"detail": "The file is too large"}, status_code=413)
    started = time.perf_counter()
    response = await call_next(request)
    if request.url.path != "/health":
        log.info("%s %s %s %.0f ms", request.method, request.url.path, response.status_code, (time.perf_counter() - started) * 1000)
    return response


@app.get("/health")
def health(settings: SettingsDep) -> Health:
    return Health(status="ok", model=settings.model if settings.llm_enabled else None, ocr=ocr.available())
