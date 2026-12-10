import asyncio
import logging
import os
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base, SessionLocal

# Import models so SQLAlchemy registers every table before init_database runs.
import models
from routers import auth, accounts, categories, transactions, budgets, goals, recurring, notifications, reports, insights, dashboard, settings, chat
from utils.recurring import generate_due_transactions
from utils.bill_reminders import create_bill_reminders

RECURRING_CHECK_SECONDS = 6 * 60 * 60
logger = logging.getLogger(__name__)


def init_database(attempts: int = 5, delay: float = 3.0):
    """Retry the database connection until the API can start."""

    for attempt in range(1, attempts + 1):
        try:
            Base.metadata.create_all(bind=engine)
            return
        except Exception as exc:
            print(f"[db] init attempt {attempt}/{attempts} failed: {exc}")
            engine.dispose()
            if attempt == attempts:
                raise
            time.sleep(delay)


def initialize_runtime_database():
    if not os.getenv("VERCEL"):
        init_database()


initialize_runtime_database()


def run_recurring_job():
    db = SessionLocal()
    try:
        create_bill_reminders(db)
        generate_due_transactions(db, include_unpaid_bills=True)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    if os.getenv("VERCEL"):
        yield
        return

    # This task handles recurring transactions and bill reminders in the background.
    async def recurring_loop():
        while True:
            try:
                await asyncio.to_thread(run_recurring_job)
            except Exception as exc:
                logger.exception("Recurring background job failed: %s", exc)
            await asyncio.sleep(RECURRING_CHECK_SECONDS)

    task = asyncio.create_task(recurring_loop())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)

# Set CORS_ORIGINS in the environment (comma separated) to allow a deployed
# frontend; local development origins stay allowed by default.
configured_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]
frontend_host = os.getenv("FRONTEND_HOST", "").strip().rstrip("/")
if frontend_host:
    if not frontend_host.startswith(("http://", "https://")):
        frontend_host = f"https://{frontend_host}"
    configured_origins.append(frontend_host)

ALLOWED_ORIGINS = configured_origins or [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,
)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}
API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"


@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    for header, value in SECURITY_HEADERS.items():
        response.headers.setdefault(header, value)

    # The interactive docs load their own assets, so they skip the strict CSP.
    if not request.url.path.startswith(("/docs", "/redoc", "/openapi.json")):
        response.headers.setdefault("Content-Security-Policy", API_CSP)

    if request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https":
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")

    return response

app.include_router(auth.router)
app.include_router(categories.router)
app.include_router(transactions.router)
app.include_router(budgets.router)
app.include_router(recurring.router)
app.include_router(notifications.router)
app.include_router(reports.router)
app.include_router(accounts.router)
app.include_router(goals.router)
app.include_router(insights.router)
app.include_router(dashboard.router)
app.include_router(settings.router)
app.include_router(chat.router)

@app.post("/cron/recurring")
def run_recurring_cron(authorization: str | None = Header(default=None)):
    cron_secret = os.getenv("CRON_SECRET", "").strip()
    if not cron_secret or authorization != f"Bearer {cron_secret}":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid cron secret.")

    db = SessionLocal()
    try:
        reminders = create_bill_reminders(db)
        result = generate_due_transactions(db, include_unpaid_bills=True)
        return {
            "reminders": reminders,
            "created_transactions": result["created"],
            "skipped_transactions": result["skipped"],
        }
    finally:
        db.close()

@app.get("/")
def home():
    return {"message": "Welcome to Personal Expense Tracker API!"}
