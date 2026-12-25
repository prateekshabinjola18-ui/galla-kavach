import pytest
from app.database import get_engine
from app.main import app
from fastapi.testclient import TestClient
from sqlalchemy import create_engine


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_health_reports_ok_when_database_answers(client, test_engine):
    app.dependency_overrides[get_engine] = lambda: test_engine
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_health_reports_503_when_database_is_down(client):
    broken = create_engine(
        "postgresql+psycopg://nobody@127.0.0.1:1/none", connect_args={"connect_timeout": 2}
    )
    app.dependency_overrides[get_engine] = lambda: broken
    response = client.get("/api/health")
    assert response.status_code == 503
    assert response.json() == {"detail": "Database unavailable"}
