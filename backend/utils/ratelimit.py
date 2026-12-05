"""In-process sliding-window rate limiter for sensitive endpoints.

Keeps a small deque of attempt timestamps per client IP and route scope. No extra
dependency and no shared state beyond this process, which is enough for a single
Uvicorn worker deployment.
"""

import os
from collections import deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request, status

WINDOW_SECONDS = 60
MAX_TRACKED_CLIENTS = 4096

_attempts: "dict[str, deque[float]]" = {}
_lock = Lock()


# X-Forwarded-For is client controlled, so it is only trusted when the app really
# runs behind a proxy (TRUST_PROXY=1). Otherwise anyone could send a fresh header
# per request and walk past the limiter.
TRUST_PROXY = (os.getenv("TRUST_PROXY") or "").strip().lower() in {"1", "true", "yes"}


def _client_ip(request: Request) -> str:
    if TRUST_PROXY:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(scope: str, max_attempts: int, window_seconds: int = WINDOW_SECONDS):
    """Return a FastAPI dependency that throttles a route per client IP."""

    def dependency(request: Request) -> None:
        key = f"{scope}:{_client_ip(request)}"
        now = monotonic()

        with _lock:
            if len(_attempts) > MAX_TRACKED_CLIENTS:
                for stale_key in [name for name, bucket in _attempts.items() if not bucket]:
                    _attempts.pop(stale_key, None)

            bucket = _attempts.setdefault(key, deque())
            while bucket and now - bucket[0] > window_seconds:
                bucket.popleft()

            if len(bucket) >= max_attempts:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Please try again in a minute.",
                    headers={"Retry-After": str(retry_after)},
                )

            bucket.append(now)

    return dependency
