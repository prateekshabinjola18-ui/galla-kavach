import os

import pytest
from app.config import REPO_ROOT
from dotenv import dotenv_values
from sqlalchemy import create_engine


@pytest.fixture(scope="session")
def test_engine():
    """Tests use their own database and fail, not skip, when it is missing."""
    name = "TEST_DATABASE_URL"
    url = os.environ.get(name) or dotenv_values(REPO_ROOT / ".env").get(name)
    if not url:
        pytest.fail(f"{name} is not set; see .env.example")
    engine = create_engine(url, connect_args={"connect_timeout": 5})
    yield engine
    engine.dispose()
