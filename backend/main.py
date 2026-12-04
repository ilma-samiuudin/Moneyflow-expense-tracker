import asyncio
import os
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base, SessionLocal
import models
from routers import auth, accounts, categories, transactions, budgets, goals, recurring, notifications, reports, insights, dashboard, settings, chat
from utils.recurring import generate_due_transactions
from utils.bill_reminders import create_bill_reminders

RECURRING_CHECK_SECONDS = 6 * 60 * 60


def init_database(attempts: int = 5, delay: float = 3.0):
    """Neon connection kabhi kabhi handshake par drop hota hai — retry karta hai."""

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


init_database()


def run_recurring_job():
    db = SessionLocal()
    try:
        create_bill_reminders(db)
        generate_due_transactions(db)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    async def recurring_loop():
        while True:
            try:
                await asyncio.to_thread(run_recurring_job)
            except Exception:
                pass
            await asyncio.sleep(RECURRING_CHECK_SECONDS)

    task = asyncio.create_task(recurring_loop())
    yield
    task.cancel()


app = FastAPI(lifespan=lifespan)

# Set CORS_ORIGINS in the environment (comma separated) to allow a deployed
# frontend; local development origins stay allowed by default.
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
] or [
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

@app.get("/")
def home():
    return {"message": "Welcome to Personal Expense Tracker API!"}
