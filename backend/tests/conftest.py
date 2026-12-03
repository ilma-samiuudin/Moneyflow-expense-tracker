import os
import sys
import tempfile
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

TEST_DB = Path(tempfile.gettempdir()) / "expense_tracker_pytest.db"

os.environ["DATABASE_URL"] = "sqlite:///" + str(TEST_DB).replace("\\", "/")
os.environ.setdefault("SECRET_KEY", "test_secret_key")

from fastapi.testclient import TestClient
import main
from database import Base, engine


@pytest.fixture(scope="session")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def auth(client):
    client.post("/auth/register", json={
        "name": "Test User",
        "email": "test@example.com",
        "password": "secret123"
    })

    response = client.post("/auth/login", json={
        "email": "test@example.com",
        "password": "secret123"
    })

    return {"Authorization": "Bearer " + response.json()["access_token"]}
