import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.api.v1.router import api_router
from app.mcp import oauth as mcp_oauth, server as mcp_server
from app.db.session import engine, Base
from app.db.user_schema import ensure_user_session_schema
from app.db.pocket_schema import ensure_pocket_subscription_schema
from app.db.account_schema import ensure_account_archive_schema, ensure_user_spreadsheet_schema
import app.models.transaction
import app.models.subscription
import app.models.account
import app.models.goal
import app.models.paycheck
import app.models.user
import app.models.category
import app.models.pocket
import app.models.sheets_cycle
import app.models.jago_pocket
import app.models.internal_loan
import app.models.mcp

from app.db.pocket_schema import ensure_pocket_schema, ensure_pocket_subscription_schema
from app.db.internal_loan_schema import ensure_internal_loan_schema
from app.db.pocket_link_schema import ensure_category_pocket_schema, ensure_goal_pocket_schema, ensure_subscription_pocket_schema

# Ensure schema migrations run before table creation to preserve legacy data
ensure_pocket_schema(engine)
Base.metadata.create_all(bind=engine)
ensure_account_archive_schema(engine)
ensure_user_spreadsheet_schema(engine)
ensure_user_session_schema(engine)
ensure_pocket_schema(engine)
ensure_internal_loan_schema(engine)
ensure_category_pocket_schema(engine)
ensure_goal_pocket_schema(engine)
ensure_subscription_pocket_schema(engine)

IS_PROD = os.getenv("ENVIRONMENT", "production").lower() == "production"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    from app.services.receipt_gmail import GmailAccessLogFilter, gmail_available, poll_gmail_receipts
    from app.services.sheets_sync import sync_closed_cycles

    access_log = logging.getLogger("uvicorn.access")
    callback_filter = GmailAccessLogFilter()
    access_log.addFilter(callback_filter)

    async def sync_loop():
        while True:
            try:
                await asyncio.to_thread(sync_closed_cycles)
            except Exception:
                logging.getLogger(__name__).exception("Sheets cycle check failed")
            await asyncio.sleep(3600)

    async def gmail_loop():
        while True:
            try:
                await asyncio.to_thread(poll_gmail_receipts)
            except Exception as exc:
                logging.getLogger(__name__).warning("Receipt Gmail polling failed (%s)", type(exc).__name__)
            await asyncio.sleep(30)

    tasks = [asyncio.create_task(sync_loop())]
    if gmail_available():
        tasks.append(asyncio.create_task(gmail_loop()))
    try:
        yield
    finally:
        access_log.removeFilter(callback_filter)
        for task in tasks:
            task.cancel()
        for task in tasks:
            with suppress(asyncio.CancelledError):
                await task


app = FastAPI(
    lifespan=lifespan,
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=None if IS_PROD else f"{settings.API_V1_STR}/openapi.json",
    docs_url=None if IS_PROD else "/docs",
    redoc_url=None if IS_PROD else "/redoc",
)

# Enable CORS with strict origin allowlist
ALLOWED_ORIGINS = [
    "https://ai7finance.alifihsan.my.id",
    "https://tillfold.alifihsan.my.id",
]
if not IS_PROD:
    ALLOWED_ORIGINS.extend([
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ])

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    # The consent page must not be framed, or a hidden overlay could steal the approval click.
    framing = "'none'" if request.url.path.startswith("/hubungkan") else "'self' https://web.telegram.org https://*.telegram.org"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://telegram.org https://accounts.google.com; "
        "frame-src 'self' https://accounts.google.com; "
        f"frame-ancestors {framing}; "
        "style-src 'self' 'unsafe-inline' https://accounts.google.com; "
        "img-src 'self' data: https:; "
        "font-src 'self' data:; "
        "connect-src 'self' https://accounts.google.com https://ai7finance.alifihsan.my.id https://tillfold.alifihsan.my.id;"
    )
    return response

# Include API Router
app.include_router(api_router, prefix=settings.API_V1_STR)
app.include_router(mcp_oauth.api, prefix=f"{settings.API_V1_STR}/ai")
app.include_router(mcp_oauth.router)
app.include_router(mcp_server.router)

# Serve Frontend static files if present
STATIC_DIR = os.path.join(os.path.dirname(__file__), "..", "static")
INDEX_PATH = os.path.join(STATIC_DIR, "index.html")
NEXT_DIR = os.path.join(STATIC_DIR, "_next")

if os.path.exists(NEXT_DIR):
    app.mount("/_next", StaticFiles(directory=NEXT_DIR), name="next_static")

@app.get("/health")
def health_check():
    return {"status": "ok", "project": settings.PROJECT_NAME, "version": settings.VERSION}

if os.path.exists(INDEX_PATH):
    @app.get("/")
    def root():
        return FileResponse(INDEX_PATH)

@app.get("/landing", include_in_schema=False)
@app.get("/landing/", include_in_schema=False)
@app.get("/dashboard", include_in_schema=False)
@app.get("/dashboard/", include_in_schema=False)
@app.get("/privasi", include_in_schema=False)
@app.get("/privasi/", include_in_schema=False)
@app.get("/syarat", include_in_schema=False)
@app.get("/syarat/", include_in_schema=False)
@app.get("/hubungkan", include_in_schema=False)
@app.get("/hubungkan/", include_in_schema=False)
def frontend_page(request: Request):
    page = request.url.path.strip("/")
    page_path = os.path.join(STATIC_DIR, f"{page}.html")
    if os.path.isfile(page_path):
        return FileResponse(page_path)
    return JSONResponse({"detail": "Not Found"}, status_code=404)

if os.path.exists(STATIC_DIR):
    real_static_dir = os.path.realpath(STATIC_DIR)

    @app.get("/{file_name:path}")
    def serve_static(file_name: str):
        clean_name = file_name.strip("/")
        # Block soft-404 fallthrough on unhandled API routes and prod docs
        if clean_name.startswith("api") or (IS_PROD and clean_name in ("docs", "redoc", "openapi.json")):
            return JSONResponse({"detail": "Not Found"}, status_code=404)

        target_path = os.path.realpath(os.path.join(STATIC_DIR, file_name))
        # Prevent directory traversal attacks
        try:
            if os.path.commonpath([real_static_dir, target_path]) != real_static_dir:
                return JSONResponse({"detail": "Forbidden"}, status_code=403)
        except ValueError:
            return JSONResponse({"detail": "Forbidden"}, status_code=403)

        if os.path.isfile(target_path):
            return FileResponse(target_path)
        if os.path.exists(INDEX_PATH):
            return FileResponse(INDEX_PATH)
        return JSONResponse({"detail": "Not Found"}, status_code=404)
