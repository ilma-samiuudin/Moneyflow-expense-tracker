import os
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from sqlalchemy.orm import Session
import database, models
from dotenv import load_dotenv

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY") or ""
if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is not set in the environment")

# A short or copied key lets anyone forge a session token. Never fail the boot
# over it in development, but say it loudly once.
_PLACEHOLDER_SECRETS = {
    "secret",
    "changeme",
    "replace_with_a_long_random_secret",
    "my_super_secret_expense_tracker_key_123",
}
if SECRET_KEY in _PLACEHOLDER_SECRETS or len(SECRET_KEY) < 32:
    print(
        "[security] SECRET_KEY is short or a placeholder. Generate one with:\n"
        "  python -c \"import secrets; print(secrets.token_hex(32))\""
    )

ALGORITHM = "HS256"

# Session ko lamba rakha hai taake har baar login na karna pare (default 30 din).
_configured_expiry = os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES")
try:
    ACCESS_TOKEN_EXPIRE_MINUTES = int(_configured_expiry or 60 * 24 * 30)
except ValueError:
    print("[security] Invalid ACCESS_TOKEN_EXPIRE_MINUTES; using 30 days.")
    ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 30

if ACCESS_TOKEN_EXPIRE_MINUTES <= 0:
    print("[security] ACCESS_TOKEN_EXPIRE_MINUTES must be positive; using 30 days.")
    ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 30

security = HTTPBearer()
optional_security = HTTPBearer(auto_error=False)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt  

def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    token = credentials.credentials
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="The session token is invalid or has expired.",
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user is None:
        raise credentials_exception
    return user


def get_optional_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_security),
    db: Session = Depends(get_db),
):
    """Return the authenticated user when a valid bearer token is supplied."""
    if credentials is None:
        return None

    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
    except JWTError:
        return None

    if user_id is None:
        return None
    return db.query(models.User).filter(models.User.id == user_id).first()
           
